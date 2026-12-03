import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Check,
  Crown,
  Eye,
  EyeOff,
  History,
  Lock,
  Shield,
  Sparkles,
  Swords,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  AVALON_ROLE_BY_ID,
  resolveUserAvatar,
  type AvalonCommand,
  type AvalonDlcId,
  type AvalonDomainEvent,
  type AvalonPlayerPublicSeat,
  type AvalonPlayerView,
} from '@deskgame/shared';
import {
  AssassinDaggerIcon,
  BrokenChaliceIcon,
  ExcaliburSwordIcon,
  HolyGrailIcon,
  LadyOfLakeIcon,
  WaxVoteSealIcon,
} from '../../design/AvalonIcons';
import { tip } from '../../design/GameTooltip';
import { OjoButton } from '../../design/OjoControls';
import {
  HeaterShieldBadge,
  OrnateCornerBrackets,
  SwallowtailButton,
} from '../../design/TactilePrimitives';
import { OJO_SPRING } from '../../design/ojoMotion';
import type { GameStageProps } from '../types';

const PHASE_LABEL: Record<AvalonPlayerView['phase'], string> = {
  TEAM_PROPOSAL: '队长组队',
  TEAM_VOTE: '圆桌投票',
  QUEST_EXECUTION: '执行任务',
  EXCALIBUR_CHOICE: '王者之剑',
  LADY_OF_THE_LAKE: '湖上夫人',
  ASSASSINATE_MERLIN: '刺杀梅林',
  FINISHED: '对局结束',
};

const DLC_META: Record<AvalonDlcId, { name: string; desc: string }> = {
  percival_morgana: { name: '派西维尔·莫甘娜', desc: '派西维尔同时看见梅林与莫甘娜，需辨真伪。' },
  mordred_oberon: { name: '莫德雷德·奥伯伦', desc: '莫德雷德隐身于梅林，奥伯伦与红方互盲。' },
  lady_of_the_lake: { name: '湖上夫人', desc: '第 2/3/4 轮后查验 1 名玩家阵营并移交信物。' },
  excalibur: { name: '王者之剑', desc: '持剑队员可偷看并反转 1 名同行者的任务牌。' },
};

const WIN_REASON_LABEL: Record<NonNullable<AvalonPlayerView['winReason']>, string> = {
  THREE_QUESTS_SUCCEEDED: '蓝方 3 圣杯获胜（刺杀落空）',
  MERLIN_ASSASSINATED: '刺客精准刺杀梅林 · 红方翻盘',
  THREE_QUESTS_FAILED: '红方破坏 3 项圣杯获胜',
  FIVE_REJECTIONS: '连续 5 次否决流局 · 红方获胜',
};

function PhaseIcon({ phase, size = 15 }: { phase: AvalonPlayerView['phase']; size?: number }) {
  switch (phase) {
    case 'TEAM_PROPOSAL':
      return <Crown style={{ width: size, height: size }} className="text-amber-300" />;
    case 'TEAM_VOTE':
      return <WaxVoteSealIcon variant="approve" size={size} />;
    case 'QUEST_EXECUTION':
      return <HolyGrailIcon size={size} />;
    case 'EXCALIBUR_CHOICE':
      return <ExcaliburSwordIcon size={size} />;
    case 'LADY_OF_THE_LAKE':
      return <LadyOfLakeIcon size={size} />;
    case 'ASSASSINATE_MERLIN':
      return <AssassinDaggerIcon size={size} />;
    default:
      return <Sparkles style={{ width: size, height: size }} className="text-amber-300" />;
  }
}

export function AvalonStage({
  view,
  myPlayerId,
  isSpectator,
  commandPending,
  playerAvatars,
  dispatchCommand,
  onBackToShelf,
}: GameStageProps<AvalonPlayerView, AvalonCommand, AvalonDomainEvent>) {
  const [selectedTeamIds, setSelectedTeamIds] = useState<string[]>([]);
  const [selectedExcaliburId, setSelectedExcaliburId] = useState<string | null>(null);
  const [selectedExcalTargetId, setSelectedExcalTargetId] = useState<string | null>(null);
  const [selectedLadyTargetId, setSelectedLadyTargetId] = useState<string | null>(null);
  const [selectedAssassinateId, setSelectedAssassinateId] = useState<string | null>(null);
  const [peekSecret, setPeekSecret] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  const actions = view.availableActions;
  const myRoleDef = view.myRole ? AVALON_ROLE_BY_ID[view.myRole] : null;
  const latestVote = view.voteHistory[view.voteHistory.length - 1] ?? null;
  const leaderSeat = useMemo(
    () => view.players.find((p) => p.playerId === view.leaderId) ?? null,
    [view.players, view.leaderId],
  );

  const visionByPlayerId = useMemo(
    () => new Map(view.myVision.map((v) => [v.playerId, v])),
    [view.myVision],
  );

  // Rotate table clockwise so mySeat sits at 6 o'clock (bottom center), others surround the round table
  const { mySeat, leftSeats, topSeats, rightSeats } = useMemo(() => {
    const myIdx = Math.max(
      0,
      view.players.findIndex((p) => p.playerId === myPlayerId),
    );
    const rotated: AvalonPlayerPublicSeat[] = [];
    for (let i = 0; i < view.players.length; i += 1) {
      rotated.push(view.players[(myIdx + i) % view.players.length]);
    }
    const me = rotated[0];
    const opps = rotated.slice(1);
    const n = opps.length;

    let leftCount = 1;
    let rightCount = 1;
    if (n >= 6 && n <= 8) {
      leftCount = 2;
      rightCount = 2;
    } else if (n >= 9) {
      leftCount = 3;
      rightCount = 3;
    }

    const left = opps.slice(0, leftCount).reverse(); // clockwise: bottom-left -> top-left
    const top = opps.slice(leftCount, n - rightCount);
    const right = opps.slice(n - rightCount); // clockwise: top-right -> bottom-right
    return { mySeat: me, leftSeats: left, topSeats: top, rightSeats: right };
  }, [view.players, myPlayerId]);

  const effectiveTeamIds = useMemo(() => {
    if (!actions?.canProposeTeam) return [];
    const validSet = new Set(view.players.map((p) => p.playerId));
    return selectedTeamIds
      .filter((id) => validSet.has(id))
      .slice(0, actions.requiredTeamSize);
  }, [actions, selectedTeamIds, view.players]);

  const effectiveExcalHolder =
    actions?.requiresExcaliburAssignment &&
    selectedExcaliburId &&
    effectiveTeamIds.includes(selectedExcaliburId) &&
    selectedExcaliburId !== myPlayerId
      ? selectedExcaliburId
      : null;

  const toggleTeamMember = (playerId: string) => {
    if (!actions?.canProposeTeam || commandPending) return;
    if (effectiveTeamIds.includes(playerId)) {
      const next = effectiveTeamIds.filter((id) => id !== playerId);
      setSelectedTeamIds(next);
      if (selectedExcaliburId === playerId) setSelectedExcaliburId(null);
      return;
    }
    if (effectiveTeamIds.length < actions.requiredTeamSize) {
      setSelectedTeamIds([...effectiveTeamIds, playerId]);
    }
  };

  const handleSeatClick = (playerId: string) => {
    if (commandPending) return;
    if (actions?.canProposeTeam) {
      toggleTeamMember(playerId);
      return;
    }
    if (actions?.canUseExcalibur && actions.excaliburTargetIds.includes(playerId)) {
      setSelectedExcalTargetId((prev) => (prev === playerId ? null : playerId));
      return;
    }
    if (actions?.canUseLadyOfLake && actions.ladyTargetIds.includes(playerId)) {
      setSelectedLadyTargetId(playerId);
      return;
    }
    if (actions?.canAssassinate && actions.assassinateTargetIds.includes(playerId)) {
      setSelectedAssassinateId(playerId);
    }
  };

  const handleSubmitProposal = async () => {
    if (!actions?.canProposeTeam || commandPending) return;
    if (effectiveTeamIds.length !== actions.requiredTeamSize) return;
    if (actions.requiresExcaliburAssignment && !effectiveExcalHolder) return;
    const ack = await dispatchCommand({
      type: 'PROPOSE_TEAM',
      teamIds: effectiveTeamIds,
      ...(effectiveExcalHolder ? { excaliburHolderId: effectiveExcalHolder } : {}),
    });
    if (ack.ok) {
      setSelectedTeamIds([]);
      setSelectedExcaliburId(null);
    }
  };

  const canInteractWithSeat = (playerId: string): boolean => {
    if (actions?.canProposeTeam) return true;
    if (actions?.canUseExcalibur && actions.excaliburTargetIds.includes(playerId)) return true;
    if (actions?.canUseLadyOfLake && actions.ladyTargetIds.includes(playerId)) return true;
    if (actions?.canAssassinate && actions.assassinateTargetIds.includes(playerId)) return true;
    return false;
  };

  const renderKnightSeat = (seat: AvalonPlayerPublicSeat, isBottomMain = false) => {
    const isMe = seat.playerId === myPlayerId;
    const isSelectedForProposal =
      actions?.canProposeTeam && effectiveTeamIds.includes(seat.playerId);
    const isSelectedSpecial =
      (actions?.canUseExcalibur && selectedExcalTargetId === seat.playerId) ||
      (actions?.canUseLadyOfLake && selectedLadyTargetId === seat.playerId) ||
      (actions?.canAssassinate && selectedAssassinateId === seat.playerId);
    const interactive = canInteractWithSeat(seat.playerId);
    const isExpected = view.pendingInteraction.expectedActors.includes(seat.playerId);
    const visionEntry = peekSecret ? visionByPlayerId.get(seat.playerId) : undefined;
    const revealedRoleDef = seat.revealedRole ? AVALON_ROLE_BY_ID[seat.revealedRole] : null;
    const prevVote = latestVote?.votes[seat.playerId];
    const showProposedBadge = actions?.canProposeTeam ? isSelectedForProposal : seat.onProposedTeam;
    const doneCurrentStep =
      (view.phase === 'TEAM_VOTE' && seat.hasVotedTeam) ||
      (view.phase === 'QUEST_EXECUTION' && seat.onProposedTeam && seat.hasSubmittedQuest);

    return (
      <motion.button
        key={seat.playerId}
        type="button"
        onClick={() => handleSeatClick(seat.playerId)}
        whileHover={interactive ? { y: -4, scale: 1.03 } : undefined}
        whileTap={interactive ? { scale: 0.96 } : undefined}
        transition={OJO_SPRING.click}
        {...tip(
          `#${seat.seatIndex + 1} ${seat.name}${isMe ? '（你）' : ''}`,
          [
            seat.isLeader ? '【本轮队长】负责挑选出征骑士名单' : '',
            showProposedBadge ? '已入选本轮圣杯出征小队' : '',
            seat.hasExcalibur ? '持有王者之剑' : '',
            seat.hasLadyOfLake ? '持有湖上夫人信物' : '',
            isExpected ? '当前正等待该骑士行动/表态' : '',
            actions?.canProposeTeam
              ? '点击选中或取消该骑士出征'
              : interactive
                ? '点击选择该骑士作为当前技能目标'
                : '圆桌骑士席位',
          ]
            .filter(Boolean)
            .join(' ｜ '),
          seat.isLeader ? '👑 队长' : isExpected ? '行动中' : undefined,
          'avalon',
        )}
        className={`relative flex flex-col items-center rounded-2xl border-2 text-center backdrop-blur-md transition-all ${
          isBottomMain ? 'min-w-[230px] px-5 py-3' : 'w-full px-3 py-2.5'
        } ${
          visionEntry
            ? visionEntry.tag === 'MYSTIC_PAIR'
              ? 'border-sky-300 bg-sky-900/90 shadow-[0_0_24px_rgba(56,189,248,0.8)]'
              : 'border-rose-400 bg-rose-950/92 shadow-[0_0_24px_rgba(251,113,133,0.85)]'
            : seat.isLeader
              ? 'turn-spotlight-gold z-20 border-amber-300 bg-gradient-to-b from-[#302006]/95 via-[#18224c]/95 to-[#0b1332]/95'
              : isSelectedForProposal || isSelectedSpecial
                ? 'z-10 border-amber-300 bg-[#1e3a8a]/95 shadow-[0_0_22px_rgba(251,191,36,0.65)]'
                : isExpected
                  ? 'turn-spotlight-ocean z-10 border-sky-300 bg-[#122a63]/95'
                  : showProposedBadge
                    ? 'border-sky-400/90 bg-[#13295f]/92 shadow-[0_0_16px_rgba(56,189,248,0.45)]'
                    : isMe
                      ? 'border-amber-400/70 bg-[#0e1c44]/92 shadow-xl'
                      : 'border-amber-400/25 bg-[#07112b]/86 opacity-90 shadow-lg hover:opacity-100'
        } ${interactive ? 'cursor-pointer' : 'cursor-default'}`}
      >
        {/* PROMINENT FLOATING LEADER CROWN HALO */}
        {seat.isLeader && (
          <div className="leader-crown-float absolute -top-5 left-1/2 z-30 flex -translate-x-1/2 items-center gap-1 rounded-full border-2 border-yellow-100 bg-gradient-to-r from-amber-500 via-yellow-300 to-amber-500 px-3.5 py-0.5 text-stone-950 shadow-[0_0_20px_rgba(251,191,36,0.95)]">
            <Crown className="h-4 w-4 fill-stone-950" />
            <span className="text-xs font-black tracking-wider">队长</span>
          </div>
        )}

        {/* Active Expected Turn Pulse Badge (when not already wearing leader crown in proposal) */}
        {isExpected && !(seat.isLeader && view.phase === 'TEAM_PROPOSAL') && (
          <span className="absolute -right-2 -top-2 z-30 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-amber-400 text-stone-950 shadow-[0_0_12px_rgba(251,191,36,0.9)]">
            <Zap className="h-4 w-4 animate-pulse fill-stone-950" />
          </span>
        )}

        {/* Done Checkmark Stamp (voted / submitted quest card) */}
        {doneCurrentStep && (
          <span className="absolute -right-2 -top-2 z-30 flex h-7 w-7 items-center justify-center rounded-full border-2 border-emerald-100 bg-emerald-500 text-stone-950 shadow-[0_0_12px_#34d399]">
            <Check className="h-4 w-4 stroke-[3]" />
          </span>
        )}

        {/* Main Avatar + Seat Number + Relics */}
        <div className="relative mt-0.5 flex items-center gap-3">
          <div className="relative">
            <img
              src={
                view.phase === 'FINISHED' && revealedRoleDef
                  ? revealedRoleDef.portrait
                  : resolveUserAvatar(playerAvatars?.[seat.playerId], seat.playerId)
              }
              alt={seat.name}
              className={`rounded-full object-cover shadow-lg ${
                isBottomMain ? 'h-15 w-15' : 'h-14 w-14'
              } ${
                seat.isLeader
                  ? 'border-[3px] border-yellow-300 ring-2 ring-amber-400/75'
                  : showProposedBadge
                    ? 'border-[3px] border-sky-300'
                    : 'border-2 border-amber-300/65'
              }`}
            />

            {/* Seat Index Chip */}
            <span className="absolute -bottom-1 -left-1 flex h-6 w-6 items-center justify-center rounded-full border border-amber-300/75 bg-[#050b1d] font-mono text-xs font-black text-amber-200 shadow">
              {seat.seatIndex + 1}
            </span>

            {/* Selected Quest Team Sword-Shield Stamp */}
            {showProposedBadge && (
              <span className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-sky-500 text-white shadow-[0_0_12px_#38bdf8]">
                <Swords className="h-4 w-4" />
              </span>
            )}
          </div>

          {/* Right Side Graphic Tokens: Name + Relics + Previous Vote Wax Seal */}
          <div className="min-w-0 text-left">
            <div className="flex items-center gap-1">
              <span
                className={`truncate font-black text-white ${
                  isBottomMain ? 'max-w-[160px] text-base' : 'max-w-[120px] text-sm'
                }`}
              >
                {seat.name}
              </span>
            </div>

            {/* Graphic Status Icons Row (Zero verbose sentences!) */}
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              {seat.hasExcalibur && (
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-amber-300/80 bg-indigo-950 shadow">
                  <ExcaliburSwordIcon size={15} />
                </span>
              )}
              {seat.hasLadyOfLake && (
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-sky-300/80 bg-sky-950 shadow">
                  <LadyOfLakeIcon size={15} />
                </span>
              )}
              {prevVote && view.phase !== 'FINISHED' && (
                <WaxVoteSealIcon
                  variant={prevVote === 'APPROVE' ? 'approve' : 'reject'}
                  size={20}
                />
              )}
              {visionEntry && (
                <span
                  className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-black ${
                    visionEntry.tag === 'MYSTIC_PAIR'
                      ? 'bg-sky-400 text-sky-950'
                      : 'bg-rose-500 text-white'
                  }`}
                >
                  <Eye className="h-3.5 w-3.5" />
                  {visionEntry.tag === 'MYSTIC_PAIR' ? '?' : '红'}
                </span>
              )}
              {view.phase === 'FINISHED' && revealedRoleDef && (
                <span
                  className={`rounded px-2 py-0.5 text-xs font-black ${
                    revealedRoleDef.alignment === 'EVIL'
                      ? 'bg-rose-600 text-white'
                      : 'bg-sky-500 text-sky-950'
                  }`}
                >
                  {revealedRoleDef.name}
                  {view.assassinatedPlayerId === seat.playerId ? ' 🗡' : ''}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Leader Excalibur Assignment Mini-Button during TEAM_PROPOSAL */}
        {actions?.canProposeTeam &&
          actions.requiresExcaliburAssignment &&
          isSelectedForProposal &&
          seat.playerId !== myPlayerId && (
            <div className="mt-2 w-full border-t border-white/15 pt-1.5">
              <span
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedExcaliburId(seat.playerId);
                }}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-black ${
                  effectiveExcalHolder === seat.playerId
                    ? 'bg-amber-400 text-stone-950 shadow'
                    : 'bg-black/50 text-amber-200 hover:bg-amber-500/30'
                }`}
              >
                <ExcaliburSwordIcon size={12} />
                {effectiveExcalHolder === seat.playerId ? '已授剑' : '授剑'}
              </span>
            </div>
          )}
      </motion.button>
    );
  };

  return (
    <div
      className="relative flex min-h-screen w-full flex-col justify-between overflow-x-hidden bg-[#04091b] bg-cover bg-center text-amber-50 select-none"
      style={{ backgroundImage: "url('/assets/avalon/round_table_bg.jpg')" }}
    >
      <div className="pointer-events-none fixed inset-0 bg-gradient-to-b from-[#040a1d]/72 via-[#07112e]/48 to-[#030714]/88" />

      {/* ==================== MINIMAL GRAPHIC HEADER ==================== */}
      <header className="relative z-20 flex flex-wrap items-center justify-between gap-2 border-b border-amber-400/25 bg-[#060e24]/88 px-3 py-2 backdrop-blur-md">
        <div className="flex flex-wrap items-center gap-2.5">
          <SwallowtailButton
            theme="avalon"
            onClick={onBackToShelf}
            tipTitle="返回桌游工作台"
            tipDesc="暂时离开桌面回到桌游工作台（断线重连可凭房间码恢复牌桌进度）。"
            icon={<ArrowLeft className="h-3.5 w-3.5" />}
          >
            工作台
          </SwallowtailButton>

          {/* Compact Round + Phase Glyph Pill */}
          <div
            {...tip(
              `第 ${view.currentQuestIndex + 1} 轮 · ${PHASE_LABEL[view.phase]}`,
              `当前队长：${leaderSeat?.name ?? '未知'} ｜ 连续否决：${view.voteTrack}/5`,
              `Q${view.currentQuestIndex + 1}`,
              'avalon',
            )}
            className="ticket-notch inline-flex cursor-default items-center gap-1.5 border border-amber-300/60 bg-[#172554] px-2.5 py-1 text-xs font-black text-amber-100"
          >
            <PhaseIcon phase={view.phase} size={15} />
            <span className="font-mono text-amber-300">Q{view.currentQuestIndex + 1}</span>
            <span>{PHASE_LABEL[view.phase]}</span>
          </div>

          {/* Graphic DLC Icons */}
          {view.enabledDlcs.map((dlc) => (
            <span
              key={dlc}
              {...tip(`已启扩展：${DLC_META[dlc].name}`, DLC_META[dlc].desc, 'DLC', 'avalon')}
              className="flex h-7 w-7 cursor-default items-center justify-center rounded-lg border border-amber-400/45 bg-amber-400/15 text-amber-200"
            >
              {dlc === 'excalibur' ? (
                <ExcaliburSwordIcon size={15} />
              ) : dlc === 'lady_of_the_lake' ? (
                <LadyOfLakeIcon size={15} />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
            </span>
          ))}
        </div>

        {/* Graphic Role Portrait Pool (Visual Portraits Instead of Text List!) + Vote History */}
        <div className="flex flex-wrap items-center gap-2">
          <div data-tour="avalon-role-pool" className="hidden items-center gap-1.5 rounded-full border border-amber-400/30 bg-black/45 px-3 py-1 md:flex">
            {view.rolePool.map((roleId, idx) => {
              const def = AVALON_ROLE_BY_ID[roleId];
              return (
                <div
                  key={`${roleId}_${idx}`}
                  {...tip(
                    def.name,
                    `${def.alignment === 'GOOD' ? '【蓝方】' : '【红方】'}${def.abilitySummary}`,
                    def.alignment === 'GOOD' ? '蓝方' : '红方',
                    'avalon',
                  )}
                  className={`relative h-8 w-8 cursor-help overflow-hidden rounded-full border-2 shadow ${
                    def.alignment === 'GOOD' ? 'border-sky-300' : 'border-rose-400'
                  }`}
                >
                  <img
                    src={def.portrait}
                    alt={def.name}
                    className="h-full w-full object-cover"
                  />
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setHistoryOpen((o) => !o)}
            {...tip(
              '历轮投票记录',
              '展开查看本局每一次发车的赞成/否决火漆印记录。',
              `${view.voteHistory.length}轮`,
              'avalon',
            )}
            className="ticket-notch inline-flex items-center gap-1.5 border border-amber-400/50 bg-[#172554]/90 px-3 py-1.5 text-xs font-black text-amber-100 hover:bg-[#1e3a8a]"
          >
            <History className="h-3.5 w-3.5 text-amber-300" />
            <span className="font-mono">{view.voteHistory.length}</span>
          </button>
        </div>
      </header>

      {/* ==================== TRUE SURROUNDING CAMELOT ROUND TABLE ==================== */}
      <main className="relative z-10 mx-auto flex w-full max-w-[1460px] flex-1 flex-col justify-between gap-4 px-3 py-4">
        {/* TOP ARC SEATS */}
        {topSeats.length > 0 && (
          <section
            data-tour="avalon-seats"
            className={`mx-auto grid w-full gap-3 pt-2 ${
              topSeats.length === 1
                ? 'max-w-xs grid-cols-1'
                : topSeats.length === 2
                  ? 'max-w-2xl grid-cols-2'
                  : topSeats.length === 3
                    ? 'max-w-4xl grid-cols-3'
                    : 'max-w-5xl grid-cols-2 sm:grid-cols-4'
            }`}
          >
            {topSeats.map((seat) => renderKnightSeat(seat))}
          </section>
        )}

        {/* MIDDLE RING: LEFT ARC SEATS + CENTER HOLY GRAIL ROUND TABLE + RIGHT ARC SEATS */}
        <section className="grid grid-cols-1 items-center gap-4 lg:grid-cols-12">
          {/* Left Arc */}
          <div className="flex flex-row justify-center gap-3 lg:col-span-3 lg:flex-col">
            {leftSeats.map((seat) => renderKnightSeat(seat))}
          </div>

          {/* Center Sculpted Camelot Round Table */}
          <div data-tour="avalon-round-table" className="relative lg:col-span-6">
            <div className="relative flex flex-col items-center rounded-[2.75rem] border-[3px] border-amber-400/70 bg-gradient-to-b from-[#0b183d]/92 via-[#060f28]/95 to-[#040a1d]/95 px-5 py-5 shadow-[0_26px_64px_rgba(2,6,23,0.95),inset_0_0_40px_rgba(251,191,36,0.12)] backdrop-blur-md">
              <OrnateCornerBrackets variant="avalon" size={20} />

              {/* Prominent Leader Indicator Strip on the Table */}
              {leaderSeat && view.phase !== 'FINISHED' && (
                <div
                  {...tip(
                    `当前队长：${leaderSeat.name}`,
                    '带发光金冠的骑士是本轮队长，负责挑选出征圣杯小队。',
                    '👑 队长',
                    'avalon',
                  )}
                  className="mb-3 inline-flex cursor-default items-center gap-2 rounded-full border border-amber-300/75 bg-amber-400/15 px-3.5 py-1 shadow-[0_0_16px_rgba(251,191,36,0.28)]"
                >
                  <Crown className="h-4 w-4 fill-amber-300 text-amber-300" />
                  <img
                    src={resolveUserAvatar(playerAvatars?.[leaderSeat.playerId], leaderSeat.playerId)}
                    alt={leaderSeat.name}
                    className="h-5 w-5 rounded-full border border-amber-200 object-cover"
                  />
                  <span className="text-xs font-black text-amber-100">{leaderSeat.name}</span>
                </div>
              )}

              {/* 5 Giant Holy Grail Quest Shields */}
              <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4">
                {view.quests.map((q, idx) => {
                  const isCurrent = idx === view.currentQuestIndex && view.phase !== 'FINISHED';
                  const variant =
                    q.status === 'SUCCEEDED'
                      ? 'sapphire'
                      : q.status === 'FAILED'
                        ? 'crimson'
                        : isCurrent
                          ? 'gold'
                          : 'navy';
                  return (
                    <div
                      key={q.questNumber}
                      {...tip(
                        `第 ${q.questNumber} 轮圣杯任务`,
                        q.status === 'SUCCEEDED'
                          ? `任务成功！开牌：${q.successCount} 成功 / ${q.failCount} 失败。`
                          : q.status === 'FAILED'
                            ? `任务失败！开牌：${q.successCount} 成功 / ${q.failCount} 失败。`
                            : `需派 ${q.requiredTeamSize} 人出征${q.requiresTwoFails ? '（本轮需 2 张失败牌才算失败！）' : ''}。`,
                        q.requiresTwoFails ? '需2败' : `${q.requiredTeamSize}人`,
                        'avalon',
                      )}
                      className={`relative flex cursor-default flex-col items-center gap-1 transition-transform ${
                        isCurrent ? 'scale-110' : ''
                      }`}
                    >
                      <HeaterShieldBadge variant={variant} className="h-15 w-13 text-lg">
                        {q.status === 'SUCCEEDED' ? (
                          <HolyGrailIcon size={26} />
                        ) : q.status === 'FAILED' ? (
                          <BrokenChaliceIcon size={26} />
                        ) : (
                          q.requiredTeamSize
                        )}
                      </HeaterShieldBadge>

                      {q.requiresTwoFails && q.status === 'PENDING' && (
                        <span className="absolute -right-1 -top-1 flex h-4.5 w-4.5 items-center justify-center rounded-full border border-rose-200 bg-rose-600 font-mono text-[9px] font-black text-white shadow">
                          2
                        </span>
                      )}

                      {q.revealedCards.length > 0 && (
                        <div className="mt-0.5 flex items-center gap-0.5">
                          {q.revealedCards.map((c, ci) => (
                            <div
                              key={ci}
                              className={`h-6 w-4.5 overflow-hidden rounded-[3px] border shadow ${
                                c === 'SUCCESS'
                                  ? 'border-sky-300 shadow-[0_0_6px_rgba(56,189,248,0.6)]'
                                  : 'border-rose-400 shadow-[0_0_6px_rgba(244,63,94,0.65)]'
                              }`}
                            >
                              <img
                                src={
                                  c === 'SUCCESS'
                                    ? '/assets/avalon/quest_success.jpg'
                                    : '/assets/avalon/quest_fail.jpg'
                                }
                                alt={c === 'SUCCESS' ? '成功' : '失败'}
                                className="h-full w-full object-cover"
                              />
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Minimal 5-Socket Rejection Wax Track (Iconic Dots, Tooltip Explains Rule) */}
              <div
                {...tip(
                  `否决流局轨（${view.voteTrack}/5）`,
                  '连续 5 次组队投票被否决将导致骑士团内乱，红方直接获胜！发车成功即清零。',
                  `${view.voteTrack}/5`,
                  'avalon',
                )}
                className="mt-4 flex cursor-default items-center gap-2 rounded-full border border-rose-400/35 bg-[#120b18]/80 px-4 py-1.5"
              >
                <WaxVoteSealIcon variant="reject" size={16} />
                {Array.from({ length: 5 }).map((_, i) => {
                  const filled = i < view.voteTrack;
                  return (
                    <span
                      key={i}
                      className={`flex h-5 w-5 items-center justify-center rounded-full border font-mono text-[10px] font-black ${
                        filled
                          ? 'border-rose-200 bg-rose-600 text-white shadow-[0_0_10px_#f43f5e]'
                          : i === 4
                            ? 'border-rose-400/70 bg-rose-950/60 text-rose-300'
                            : 'border-white/20 bg-black/45 text-white/45'
                      }`}
                    >
                      {i === 4 ? '☠' : i + 1}
                    </span>
                  );
                })}
              </div>

              {/* Compact Iconic Center Action Console (Minimal Words, Clear Action Buttons) */}
              <div className="mt-4 flex min-h-[48px] w-full flex-wrap items-center justify-center gap-3 border-t border-amber-400/20 pt-3.5">
                {view.phase === 'TEAM_PROPOSAL' &&
                  (actions?.canProposeTeam ? (
                    <OjoButton
                      theme="avalon"
                      disabled={
                        commandPending ||
                        effectiveTeamIds.length !== actions.requiredTeamSize ||
                        (actions.requiresExcaliburAssignment && !effectiveExcalHolder)
                      }
                      onClick={() => void handleSubmitProposal()}
                      tipTitle="提交圣杯出征名单"
                      tipDesc={
                        actions.requiresExcaliburAssignment
                          ? `请在圆桌点选 ${actions.requiredTeamSize} 名骑士，并点选 1 名同行队员的「授剑」标签后发车。`
                          : `请在圆桌点选 ${actions.requiredTeamSize} 名骑士后点击确认发车！`
                      }
                      icon={<Swords className="h-4 w-4" />}
                    >
                      发车 ({effectiveTeamIds.length}/{actions.requiredTeamSize})
                    </OjoButton>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-black/40 px-3.5 py-1.5 text-xs font-black text-amber-200/85">
                      <Crown className="h-4 w-4 text-amber-300" />
                      {leaderSeat?.name ?? '队长'} 组队中...
                    </span>
                  ))}

                {view.phase === 'TEAM_VOTE' &&
                  (actions?.canVoteTeam ? (
                    <>
                      <OjoButton
                        theme="lifeboat"
                        disabled={commandPending}
                        onClick={() =>
                          void dispatchCommand({ type: 'VOTE_TEAM', vote: 'APPROVE' })
                        }
                        tipTitle="赞成发车"
                        tipDesc="投出赞成白印：过半赞成则本支队伍立即出征执行圣杯任务。"
                        icon={<WaxVoteSealIcon variant="approve" size={18} />}
                      >
                        赞成
                      </OjoButton>
                      <OjoButton
                        theme="walnut"
                        disabled={commandPending}
                        onClick={() =>
                          void dispatchCommand({ type: 'VOTE_TEAM', vote: 'REJECT' })
                        }
                        tipTitle="否决队伍"
                        tipDesc="投出反对红印：未过半则换下一位队长且否决轨 +1。"
                        icon={<WaxVoteSealIcon variant="reject" size={18} />}
                      >
                        否决
                      </OjoButton>
                    </>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3.5 py-1.5 text-xs font-black text-emerald-200">
                      <Check className="h-4 w-4" /> 已盖印 · 等待全员
                    </span>
                  ))}

                {view.phase === 'QUEST_EXECUTION' &&
                  (actions?.canSubmitQuestCard ? (
                    <div className="flex items-center justify-center gap-4">
                      <motion.button
                        type="button"
                        disabled={commandPending}
                        whileHover={{ y: -8, scale: 1.06 }}
                        whileTap={{ scale: 0.95 }}
                        transition={OJO_SPRING.click}
                        onClick={() =>
                          void dispatchCommand({ type: 'SUBMIT_QUEST_CARD', result: 'SUCCESS' })
                        }
                        {...tip(
                          '投出【圣杯成功】任务牌',
                          '为本轮任务秘密献上一张圣光圣杯成功牌。',
                          '成功',
                          'avalon',
                        )}
                        className="group relative h-28 w-20 overflow-hidden rounded-xl border-2 border-sky-300 bg-[#071836] shadow-[0_10px_24px_rgba(56,189,248,0.45)] disabled:opacity-50"
                      >
                        <img
                          src="/assets/avalon/quest_success.jpg"
                          alt="成功"
                          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                        />
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#041026]/95 via-[#041026]/70 to-transparent py-1 text-center text-xs font-black tracking-widest text-sky-100">
                          成功
                        </div>
                      </motion.button>
                      {actions.allowedQuestCards.includes('FAIL') && (
                        <motion.button
                          type="button"
                          disabled={commandPending}
                          whileHover={{ y: -8, scale: 1.06 }}
                          whileTap={{ scale: 0.95 }}
                          transition={OJO_SPRING.click}
                          onClick={() =>
                            void dispatchCommand({ type: 'SUBMIT_QUEST_CARD', result: 'FAIL' })
                          }
                          {...tip(
                            '暗投【圣杯失败】任务牌',
                            '红方专属：混入 1 张暗影破坏失败牌（洗混后匿名公开）。',
                            '破坏',
                            'avalon',
                          )}
                          className="group relative h-28 w-20 overflow-hidden rounded-xl border-2 border-rose-400 bg-[#24060d] shadow-[0_10px_24px_rgba(244,63,94,0.5)] disabled:opacity-50"
                        >
                          <img
                            src="/assets/avalon/quest_fail.jpg"
                            alt="失败"
                            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                          />
                          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#1a0409]/95 via-[#1a0409]/70 to-transparent py-1 text-center text-xs font-black tracking-widest text-rose-100">
                            失败
                          </div>
                        </motion.button>
                      )}
                    </div>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-black/40 px-3.5 py-1.5 text-xs font-black text-sky-200">
                      <HolyGrailIcon size={16} /> 圣杯任务执行中...
                    </span>
                  ))}

                {view.phase === 'EXCALIBUR_CHOICE' &&
                  (actions?.canUseExcalibur ? (
                    <>
                      <OjoButton
                        theme="avalon"
                        disabled={commandPending || !selectedExcalTargetId}
                        onClick={() =>
                          selectedExcalTargetId &&
                          void dispatchCommand({
                            type: 'USE_EXCALIBUR',
                            targetPlayerId: selectedExcalTargetId,
                          })
                        }
                        tipTitle="挥剑反转目标任务牌"
                        tipDesc="先在圆桌点选 1 名同行队员，再点此偷看并反转他的任务牌！"
                        icon={<ExcaliburSwordIcon size={16} />}
                      >
                        挥剑反转
                      </OjoButton>
                      <button
                        type="button"
                        disabled={commandPending}
                        onClick={() =>
                          void dispatchCommand({ type: 'USE_EXCALIBUR', targetPlayerId: null })
                        }
                        {...tip('不使用王者之剑', '保持原状直接洗混开牌。', undefined, 'avalon')}
                        className="ticket-notch border border-white/30 bg-white/10 px-4 py-2 text-xs font-black text-white hover:bg-white/20"
                      >
                        收剑
                      </button>
                    </>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-black/40 px-3.5 py-1.5 text-xs font-black text-amber-200">
                      <ExcaliburSwordIcon size={16} /> 王者之剑裁决中...
                    </span>
                  ))}

                {view.phase === 'LADY_OF_THE_LAKE' &&
                  (actions?.canUseLadyOfLake ? (
                    <OjoButton
                      theme="avalon"
                      disabled={commandPending || !selectedLadyTargetId}
                      onClick={() =>
                        selectedLadyTargetId &&
                        void dispatchCommand({
                          type: 'USE_LADY_OF_LAKE',
                          targetPlayerId: selectedLadyTargetId,
                        })
                      }
                      tipTitle="秘密查验阵营"
                      tipDesc="先在圆桌点选 1 名未持过信物的玩家，再点此秘密查验阵营并移交信物。"
                      icon={<LadyOfLakeIcon size={16} />}
                    >
                      查验阵营
                    </OjoButton>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-black/40 px-3.5 py-1.5 text-xs font-black text-sky-200">
                      <LadyOfLakeIcon size={16} /> 湖上夫人查验中...
                    </span>
                  ))}

                {view.phase === 'ASSASSINATE_MERLIN' &&
                  (actions?.canAssassinate ? (
                    <OjoButton
                      theme="splendor"
                      disabled={commandPending || !selectedAssassinateId}
                      onClick={() =>
                        selectedAssassinateId &&
                        void dispatchCommand({
                          type: 'ASSASSINATE',
                          targetPlayerId: selectedAssassinateId,
                        })
                      }
                      tipTitle="发动绝命刺杀"
                      tipDesc="先在圆桌点选怀疑是梅林的骑士，再点此一击刺杀！"
                      icon={<AssassinDaggerIcon size={16} />}
                    >
                      刺杀梅林
                    </OjoButton>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-950/80 px-3.5 py-1.5 text-xs font-black text-rose-200">
                      <AssassinDaggerIcon size={16} /> 刺客瞄准梅林中...
                    </span>
                  ))}

                {view.phase === 'FINISHED' && view.winReason && (
                  <div className="flex flex-wrap items-center justify-center gap-2.5">
                    <span className="ticket-notch bg-amber-400 px-3 py-1 text-xs font-black text-stone-950">
                      {view.winnerAlignment === 'GOOD' ? '🏆 蓝方胜利' : '🗡 红方胜利'}
                    </span>
                    <span className="text-xs font-black text-amber-200">
                      {WIN_REASON_LABEL[view.winReason]}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right Arc */}
          <div className="flex flex-row justify-center gap-3 lg:col-span-3 lg:flex-col">
            {rightSeats.map((seat) => renderKnightSeat(seat))}
          </div>
        </section>

        {/* BOTTOM 6 O'CLOCK SEAT: MY MAIN SEAT + GRAPHIC VOTE HISTORY DRAWER */}
        <section className="flex flex-col items-center gap-3">
          {mySeat && <div className="pt-2">{renderKnightSeat(mySeat, true)}</div>}

          {historyOpen && (
            <div className="w-full max-w-4xl rounded-2xl border border-amber-400/40 bg-[#060d24]/95 p-3.5 shadow-2xl">
              <div className="mb-2 flex items-center justify-between text-xs font-black text-amber-200">
                <span className="flex items-center gap-1.5">
                  <History className="h-3.5 w-3.5" /> 投票记录
                </span>
                <button
                  type="button"
                  onClick={() => setHistoryOpen(false)}
                  {...tip('收起投票记录', '关闭历轮投票详情面板。', undefined, 'avalon')}
                  className="rounded p-1 hover:bg-white/10"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {view.voteHistory.length === 0 ? (
                <div className="text-xs text-indigo-200/70">暂无记录</div>
              ) : (
                <div className="grid max-h-36 grid-cols-1 gap-2 overflow-y-auto md:grid-cols-2">
                  {view.voteHistory.map((h, idx) => (
                    <div
                      key={idx}
                      className="ticket-notch border border-white/15 bg-black/40 px-3 py-2 text-xs"
                    >
                      <div className="flex items-center justify-between font-black">
                        <span className="flex items-center gap-1 font-mono text-[11px] text-amber-200">
                          Q{h.questNumber}-{h.attempt} · 👑
                          {view.players.find((p) => p.playerId === h.leaderId)?.name}
                        </span>
                        <span className={h.approved ? 'text-emerald-300' : 'text-rose-300'}>
                          {h.approved ? '✓' : '✕'} {h.approveCount}:{h.rejectCount}
                        </span>
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {view.players.map((p) => (
                          <span
                            key={p.playerId}
                            className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                              h.votes[p.playerId] === 'APPROVE'
                                ? 'bg-sky-500/30 text-sky-100'
                                : 'bg-rose-500/30 text-rose-200'
                            }`}
                          >
                            {p.name}
                            <WaxVoteSealIcon
                              variant={h.votes[p.playerId] === 'APPROVE' ? 'approve' : 'reject'}
                              size={12}
                            />
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      </main>

      {/* ==================== BOTTOM BAR: COMPACT PRESS-AND-HOLD ANTI-PEEK RELIQUARY ==================== */}
      <footer data-tour="avalon-secret-bar" className="relative z-20 border-t border-amber-400/25 bg-[#050b1d]/92 px-4 py-2.5 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          {isSpectator || !myRoleDef ? (
            <div className="flex items-center gap-2 text-xs font-bold text-indigo-200">
              <Users className="h-4 w-4 text-amber-300" />
              <span>观战席</span>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onPointerDown={() => setPeekSecret(true)}
                onPointerUp={() => setPeekSecret(false)}
                onPointerLeave={() => setPeekSecret(false)}
                onPointerCancel={() => setPeekSecret(false)}
                {...tip(
                  '防偷窥暗夜秘卷（按住查看）',
                  '长按揭示你的秘密身份、暗夜视野、湖上夫人查验与王者之剑记录，并在圆桌同步高亮目标；松手立即加密防窥！',
                  '按住查看',
                  'avalon',
                )}
                className={`ticket-notch flex items-center gap-2 border-2 px-4 py-1.5 text-xs font-black shadow-lg transition ${
                  peekSecret
                    ? 'border-amber-200 bg-amber-400 text-stone-950'
                    : 'border-amber-400/70 bg-[#172554] text-amber-100 hover:bg-[#1e3a8a]'
                }`}
              >
                {peekSecret ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                <span>{peekSecret ? '松手收起' : '按住看身份'}</span>
              </button>

              {peekSecret ? (
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="ticket-notch flex items-center gap-2 border border-amber-300/70 bg-[#0d193d] px-2.5 py-1 text-xs font-black">
                    <img
                      src={myRoleDef.portrait}
                      alt={myRoleDef.name}
                      className="h-8 w-8 rounded-md border border-amber-300 object-cover"
                    />
                    <span className={myRoleDef.alignment === 'EVIL' ? 'text-rose-300' : 'text-sky-200'}>
                      {myRoleDef.name}
                    </span>
                  </div>

                  {view.myVision.map((vis) => (
                    <span
                      key={vis.playerId}
                      className="ticket-notch inline-flex items-center gap-1 border border-rose-300/60 bg-rose-950/80 px-2 py-1 text-[11px] font-black text-rose-100"
                    >
                      <Eye className="h-3 w-3" />#{vis.seatIndex + 1} {vis.playerName}
                    </span>
                  ))}

                  {view.myLadyChecks.map((chk, idx) => (
                    <span
                      key={idx}
                      className="ticket-notch inline-flex items-center gap-1 border border-sky-300/60 bg-sky-950/80 px-2 py-1 text-[11px] font-black text-sky-100"
                    >
                      <LadyOfLakeIcon size={13} />
                      {chk.targetName}·{chk.alignment === 'GOOD' ? '蓝' : '红'}
                    </span>
                  ))}

                  {view.myExcaliburPeeks.map((pk, idx) => (
                    <span
                      key={idx}
                      className="ticket-notch inline-flex items-center gap-1 border border-amber-300/60 bg-amber-950/80 px-2 py-1 text-[11px] font-black text-amber-100"
                    >
                      <ExcaliburSwordIcon size={13} />
                      {pk.targetName}:{pk.originalCard === 'FAIL' ? '败→胜' : '胜→败'}
                    </span>
                  ))}
                </div>
              ) : (
                <Lock className="h-4 w-4 text-amber-300/70" />
              )}
            </div>
          )}

          <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold text-amber-200/65">
            <Shield className="h-3.5 w-3.5 text-amber-300/75" />
            <span>{view.players.length}P</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
