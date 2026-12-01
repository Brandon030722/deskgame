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
  Users,
  X,
} from 'lucide-react';
import {
  AVALON_ROLE_BY_ID,
  resolveUserAvatar,
  type AvalonCommand,
  type AvalonDlcId,
  type AvalonDomainEvent,
  type AvalonPlayerView,
} from '@deskgame/shared';
import {
  AssassinDaggerIcon,
  BrokenChaliceIcon,
  ExcaliburSwordIcon,
  HolyGrailIcon,
  LadyOfLakeIcon,
  MerlinEyeIcon,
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
  TEAM_PROPOSAL: '队长组队发车',
  TEAM_VOTE: '圆桌全员投票',
  QUEST_EXECUTION: '执行圣杯任务',
  EXCALIBUR_CHOICE: '王者之剑裁决',
  LADY_OF_THE_LAKE: '湖上夫人查验',
  ASSASSINATE_MERLIN: '终局刺杀梅林',
  FINISHED: '圣杯对局已结算',
};

const DLC_SHORT_NAME: Record<AvalonDlcId, string> = {
  percival_morgana: '派西维尔·莫甘娜',
  mordred_oberon: '莫德雷德·奥伯伦',
  lady_of_the_lake: '湖上夫人',
  excalibur: '王者之剑',
};

const WIN_REASON_LABEL: Record<NonNullable<AvalonPlayerView['winReason']>, string> = {
  THREE_QUESTS_SUCCEEDED: '蓝方率先完成 3 项圣杯且刺客刺杀梅林落空！',
  MERLIN_ASSASSINATED: '蓝方完成 3 项圣杯后，刺客精准识破并刺杀梅林，红方反败为胜！',
  THREE_QUESTS_FAILED: '红方累计破坏 3 项圣杯任务，暗影降临卡美洛！',
  FIVE_REJECTIONS: '圆桌连续否决 5 次组队方案，骑士团内乱崩溃，红方直接获胜！',
};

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

  const visionByPlayerId = useMemo(
    () => new Map(view.myVision.map((v) => [v.playerId, v])),
    [view.myVision],
  );

  // Cleanly keep local proposal selection bounded by current quest team size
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

  return (
    <div
      className="relative flex min-h-screen w-full flex-col justify-between overflow-x-hidden bg-[#04091b] bg-cover bg-center text-amber-50 select-none"
      style={{ backgroundImage: "url('/assets/avalon/round_table_bg.jpg')" }}
    >
      <div className="pointer-events-none fixed inset-0 bg-gradient-to-b from-[#040a1d]/75 via-[#07112e]/50 to-[#030714]/88" />

      {/* ==================== TOP BAR: BACK, PHASE STATUS & ROLE POOL ==================== */}
      <header className="relative z-20 flex flex-wrap items-center justify-between gap-3 border-b border-amber-400/25 bg-[#060e24]/88 px-4 py-2.5 backdrop-blur-md">
        <div className="flex flex-wrap items-center gap-3">
          <SwallowtailButton
            theme="avalon"
            onClick={onBackToShelf}
            tipTitle="返回藏书阁书架"
            tipDesc="暂时离开桌面回到书架（断线重连可凭房间码恢复牌桌进度）。"
            icon={<ArrowLeft className="h-3.5 w-3.5" />}
          >
            书架
          </SwallowtailButton>

          <span className="ticket-notch inline-flex items-center gap-1.5 border border-amber-300/60 bg-[#172554] px-3 py-1 text-xs font-black text-amber-100">
            <HolyGrailIcon size={16} />
            第 {view.currentQuestIndex + 1} 轮 · {PHASE_LABEL[view.phase]}
          </span>

          {view.enabledDlcs.map((dlc) => (
            <span
              key={dlc}
              className="ticket-notch hidden border border-amber-400/40 bg-amber-400/15 px-2.5 py-0.5 text-[10px] font-black text-amber-200 sm:inline-flex"
            >
              {DLC_SHORT_NAME[dlc]}
            </span>
          ))}
        </div>

        {/* Role Composition Pool + History Toggle */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="hidden items-center gap-1 rounded-xl border border-amber-400/25 bg-black/35 px-2.5 py-1 lg:flex">
            <span className="mr-1 text-[10px] font-black text-amber-300/85">本局身份池</span>
            {view.rolePool.map((roleId, idx) => {
              const def = AVALON_ROLE_BY_ID[roleId];
              return (
                <span
                  key={`${roleId}_${idx}`}
                  {...tip(def.name, `${def.alignment === 'GOOD' ? '【蓝方】' : '【红方】'}${def.abilitySummary}`, undefined, 'avalon')}
                  className={`ticket-notch cursor-help border px-1.5 py-0.5 text-[10px] font-black ${
                    def.alignment === 'GOOD'
                      ? 'border-sky-300/50 bg-sky-600/35 text-sky-100'
                      : 'border-rose-400/55 bg-rose-700/35 text-rose-100'
                  }`}
                >
                  {def.name}
                </span>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setHistoryOpen((o) => !o)}
            {...tip(
              '查验历轮投票公报',
              '展开查看本局每一次发车的赞成/否决火漆印记录，分析各骑士站边逻辑。',
              `${view.voteHistory.length}轮`,
              'avalon',
            )}
            className="ticket-notch inline-flex items-center gap-1.5 border border-amber-400/50 bg-[#172554]/90 px-3 py-1.5 text-xs font-black text-amber-100 hover:bg-[#1e3a8a]"
          >
            <History className="h-3.5 w-3.5 text-amber-300" />
            <span>投票公报 ({view.voteHistory.length})</span>
          </button>
        </div>
      </header>

      {/* ==================== MAIN ROUND TABLE ARENA ==================== */}
      <main className="relative z-10 mx-auto flex w-full max-w-7xl flex-1 flex-col justify-center gap-4 px-4 py-4">
        {/* Top/Ring Knight Seats Grid */}
        <div
          className={`grid gap-2.5 ${
            view.players.length <= 6
              ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6'
              : view.players.length <= 8
                ? 'grid-cols-2 sm:grid-cols-4 lg:grid-cols-4'
                : 'grid-cols-2 sm:grid-cols-5 lg:grid-cols-5'
          }`}
        >
          {view.players.map((seat) => {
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
            const revealedRoleDef = seat.revealedRole
              ? AVALON_ROLE_BY_ID[seat.revealedRole]
              : null;
            const prevVote = latestVote?.votes[seat.playerId];
            const showProposedBadge =
              actions?.canProposeTeam ? isSelectedForProposal : seat.onProposedTeam;

            return (
              <motion.button
                key={seat.playerId}
                type="button"
                onClick={() => handleSeatClick(seat.playerId)}
                whileHover={interactive ? { y: -3 } : undefined}
                whileTap={interactive ? { scale: 0.97 } : undefined}
                transition={OJO_SPRING.click}
                {...tip(
                  `#${seat.seatIndex + 1} ${seat.name}${isMe ? '（你）' : ''}`,
                  [
                    seat.isLeader ? '本轮队长' : '',
                    showProposedBadge ? '已列入出征圣杯小队' : '',
                    seat.hasExcalibur ? '持有王者之剑' : '',
                    seat.hasLadyOfLake ? '持有湖上夫人信物' : '',
                    isExpected ? '当前正等待该骑士表态或行动' : '',
                    actions?.canProposeTeam
                      ? '点击将其选入或移出本轮出征骑士队伍'
                      : interactive
                        ? '点击选中该骑士作为当前阶段技能目标'
                        : '圆桌骑士席位',
                  ]
                    .filter(Boolean)
                    .join(' · '),
                  seat.isLeader ? '队长' : isExpected ? '待操作' : undefined,
                  'avalon',
                )}
                className={`ticket-notch relative flex flex-col justify-between border-2 p-3 text-left shadow-xl transition ${
                  visionEntry
                    ? visionEntry.tag === 'MYSTIC_PAIR'
                      ? 'border-sky-300 bg-sky-900/85 ring-2 ring-sky-300/70'
                      : 'border-rose-400 bg-rose-950/88 ring-2 ring-rose-400/75'
                    : isSelectedForProposal || isSelectedSpecial
                      ? 'border-amber-300 bg-[#1e3a8a]/92 ring-2 ring-amber-300/70'
                      : showProposedBadge
                        ? 'border-sky-300/90 bg-[#152d6b]/90'
                        : isMe
                          ? 'border-amber-400/75 bg-[#101f4a]/92'
                          : 'border-amber-400/30 bg-[#08122e]/88'
                } ${interactive ? 'cursor-pointer' : 'cursor-default'}`}
              >
                {/* Seat Header: Q-Avatar + Index + Leader Crown + Excalibur/Lady */}
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <img
                      src={resolveUserAvatar(playerAvatars?.[seat.playerId], seat.playerId)}
                      alt={seat.name}
                      className="h-7 w-7 shrink-0 rounded-full border-2 border-amber-300/75 object-cover shadow"
                    />
                    <span className="shrink-0 rounded bg-black/45 px-1.5 py-0.5 font-mono text-[10px] font-black text-amber-300">
                      #{seat.seatIndex + 1}
                    </span>
                    <span className="truncate text-xs font-black text-white">{seat.name}</span>
                  </div>

                  <div className="flex items-center gap-1">
                    {seat.isLeader && (
                      <span className="rounded bg-amber-400 p-0.5 text-stone-950 shadow">
                        <Crown className="h-3.5 w-3.5" />
                      </span>
                    )}
                    {seat.hasExcalibur && (
                      <span className="rounded bg-indigo-950/90 p-0.5 border border-amber-300/60">
                        <ExcaliburSwordIcon size={14} />
                      </span>
                    )}
                    {seat.hasLadyOfLake && (
                      <span className="rounded bg-sky-950/90 p-0.5 border border-sky-300/70">
                        <LadyOfLakeIcon size={14} />
                      </span>
                    )}
                  </div>
                </div>

                {/* Middle Status: Revealed Role on Finish / Night Vision Alert / Action Status */}
                <div className="mt-2 flex items-center justify-between gap-2">
                  {view.phase === 'FINISHED' && revealedRoleDef ? (
                    <div className="flex items-center gap-2">
                      <img
                        src={revealedRoleDef.portrait}
                        alt={revealedRoleDef.name}
                        className="h-9 w-9 rounded-lg border border-amber-300/70 object-cover"
                      />
                      <div>
                        <div
                          className={`text-xs font-black ${
                            revealedRoleDef.alignment === 'EVIL' ? 'text-rose-300' : 'text-sky-200'
                          }`}
                        >
                          {revealedRoleDef.name}
                        </div>
                        <div className="text-[10px] opacity-75">
                          {view.assassinatedPlayerId === seat.playerId ? '遭刺杀目标' : revealedRoleDef.alignment === 'EVIL' ? '红方' : '蓝方'}
                        </div>
                      </div>
                    </div>
                  ) : visionEntry ? (
                    <span className="inline-flex items-center gap-1 rounded bg-black/50 px-2 py-0.5 text-[11px] font-black text-amber-200">
                      <Eye className="h-3 w-3" /> {visionEntry.label}
                    </span>
                  ) : (
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-indigo-100/80">
                      {showProposedBadge && (
                        <span className="inline-flex items-center gap-0.5 rounded bg-sky-400 px-1.5 py-0.5 text-[10px] font-black text-sky-950">
                          <Shield className="h-3 w-3" /> 出征
                        </span>
                      )}
                      {view.phase === 'TEAM_VOTE' && (
                        <span className={seat.hasVotedTeam ? 'text-emerald-300' : 'text-amber-300'}>
                          {seat.hasVotedTeam ? '已盖章' : '思考中...'}
                        </span>
                      )}
                      {view.phase === 'QUEST_EXECUTION' && seat.onProposedTeam && (
                        <span className={seat.hasSubmittedQuest ? 'text-emerald-300' : 'text-amber-300'}>
                          {seat.hasSubmittedQuest ? '已交圣杯卡' : '执行任务...'}
                        </span>
                      )}
                      {view.phase === 'TEAM_PROPOSAL' && seat.isLeader && (
                        <span className="text-amber-300">点选队员中...</span>
                      )}
                    </div>
                  )}

                  {/* Previous Vote Wax Seal Indicator */}
                  {prevVote && view.phase !== 'FINISHED' && (
                    <WaxVoteSealIcon variant={prevVote === 'APPROVE' ? 'approve' : 'reject'} size={18} />
                  )}
                </div>

                {/* If Leader is choosing Excalibur holder during TEAM_PROPOSAL */}
                {actions?.canProposeTeam &&
                  actions.requiresExcaliburAssignment &&
                  isSelectedForProposal &&
                  seat.playerId !== myPlayerId && (
                    <div className="mt-2 border-t border-white/15 pt-1.5">
                      <span
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedExcaliburId(seat.playerId);
                        }}
                        className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-black ${
                          effectiveExcalHolder === seat.playerId
                            ? 'bg-amber-400 text-stone-950'
                            : 'bg-black/45 text-amber-200 hover:bg-amber-500/30'
                        }`}
                      >
                        <ExcaliburSwordIcon size={12} />
                        {effectiveExcalHolder === seat.playerId ? '已授予王者之剑' : '点此授剑'}
                      </span>
                    </div>
                  )}
              </motion.button>
            );
          })}
        </div>

        {/* Center Board: 5 Quest Shields + 5 Vote Rejection Sockets + Active Command Console */}
        <div className="relative rounded-2xl border-2 border-amber-400/60 bg-[#060f28]/90 p-5 shadow-[0_24px_56px_rgba(2,6,23,0.92)] backdrop-blur-md">
          <OrnateCornerBrackets variant="avalon" size={24} />

          {/* Quest Shields Row & Vote Rejection Track */}
          <div className="flex flex-wrap items-center justify-between gap-6 border-b border-amber-400/20 pb-4">
            <div className="flex flex-wrap items-center gap-4">
              {view.quests.map((q, idx) => {
                const variant =
                  q.status === 'SUCCEEDED'
                    ? 'sapphire'
                    : q.status === 'FAILED'
                      ? 'crimson'
                      : idx === view.currentQuestIndex
                        ? 'gold'
                        : 'navy';
                return (
                  <div
                    key={q.questNumber}
                    {...tip(
                      `第 ${q.questNumber} 轮圣杯任务`,
                      q.status === 'SUCCEEDED'
                        ? `本轮成功！开牌结果：${q.successCount} 成功 / ${q.failCount} 失败。`
                        : q.status === 'FAILED'
                          ? `本轮失败！开牌结果：${q.successCount} 成功 / ${q.failCount} 失败。`
                          : `需要派遣 ${q.requiredTeamSize} 名骑士出征${q.requiresTwoFails ? '（本轮需 2 张失败才判定失败！）' : ''}。`,
                      q.requiresTwoFails ? '需2败' : `${q.requiredTeamSize}人`,
                      'avalon',
                    )}
                    className="flex flex-col items-center gap-1"
                  >
                    <HeaterShieldBadge variant={variant} className="h-14 w-12 text-base">
                      {q.status === 'SUCCEEDED' ? (
                        <HolyGrailIcon size={24} />
                      ) : q.status === 'FAILED' ? (
                        <BrokenChaliceIcon size={24} />
                      ) : (
                        q.requiredTeamSize
                      )}
                    </HeaterShieldBadge>
                    <span className="text-[10px] font-black text-amber-200/85">
                      第{q.questNumber}轮{q.requiresTwoFails ? '·2败' : ''}
                    </span>
                    {q.revealedCards.length > 0 && (
                      <div className="flex items-center gap-0.5">
                        {q.revealedCards.map((c, ci) =>
                          c === 'SUCCESS' ? (
                            <HolyGrailIcon key={ci} size={13} />
                          ) : (
                            <BrokenChaliceIcon key={ci} size={13} />
                          ),
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* 5-Socket Consecutive Vote Rejection Hammer Track */}
            <div className="ticket-notch border border-rose-400/35 bg-[#120b18]/80 px-4 py-2.5">
              <div className="text-[10px] font-black text-rose-200">
                否决锤轨（连续 5 次流局红方直接夺胜：{view.voteTrack}/5）
              </div>
              <div className="mt-1.5 flex items-center gap-2">
                {Array.from({ length: 5 }).map((_, i) => {
                  const filled = i < view.voteTrack;
                  return (
                    <span
                      key={i}
                      className={`flex h-6 w-6 items-center justify-center rounded-full border font-mono text-[10px] font-black ${
                        filled
                          ? 'border-rose-300 bg-rose-600 text-white shadow-[0_0_8px_#f43f5e]'
                          : i === 4
                            ? 'border-rose-400/60 bg-rose-950/50 text-rose-300'
                            : 'border-white/20 bg-black/40 text-white/50'
                      }`}
                    >
                      {i + 1}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Phase Interactive Command Console */}
          <div className="mt-4">
            {view.phase === 'TEAM_PROPOSAL' && (
              <div className="flex flex-wrap items-center justify-between gap-4">
                {actions?.canProposeTeam ? (
                  <>
                    <div className="space-y-1">
                      <div className="text-sm font-black text-amber-200">
                        <Crown className="mr-1 inline h-4 w-4 text-amber-300" />
                        你是本轮队长：请在上方圆桌点选 {actions.requiredTeamSize} 名骑士出征
                        （已选 {effectiveTeamIds.length}/{actions.requiredTeamSize}）
                      </div>
                      {actions.requiresExcaliburAssignment && (
                        <div className="text-xs font-bold text-sky-200">
                          王者之剑扩展已启用：请点击 1 名除你以外的入选队员卡片右下角「点此授剑」
                          {effectiveExcalHolder ? '（已授剑）' : '（必选）'}
                        </div>
                      )}
                    </div>
                    <OjoButton
                      theme="avalon"
                      disabled={
                        commandPending ||
                        effectiveTeamIds.length !== actions.requiredTeamSize ||
                        (actions.requiresExcaliburAssignment && !effectiveExcalHolder)
                      }
                      onClick={() => void handleSubmitProposal()}
                      tipTitle="提交圣杯出征名单"
                      tipDesc="向圆桌全体骑士公示本轮出征名单，随后立即开启全员火漆投票！"
                      icon={<Shield className="h-4 w-4" />}
                    >
                      确认发车名单
                    </OjoButton>
                  </>
                ) : (
                  <div className="flex w-full items-center justify-center gap-2 py-2 text-sm font-bold text-indigo-100/85">
                    <Sparkles className="h-4 w-4 text-amber-300" />
                    正在等待队长【
                    {view.players.find((p) => p.playerId === view.leaderId)?.name ?? '队长'}
                    】商议并点名出征骑士...
                  </div>
                )}
              </div>
            )}

            {view.phase === 'TEAM_VOTE' && (
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-black text-amber-100">
                    本轮提议出征名单：
                    {view.proposedTeamIds
                      .map((id) => view.players.find((p) => p.playerId === id)?.name ?? id)
                      .join('、')}
                  </div>
                  <div className="mt-1 text-xs text-indigo-200/80">
                    {actions?.canVoteTeam
                      ? '请亮出你的决断火漆印（超过半数赞成即可发车，平票视为否决）：'
                      : '你已完成投票，等待其余圆桌骑士盖印表态...'}
                  </div>
                </div>

                {actions?.canVoteTeam && (
                  <div className="flex items-center gap-3">
                    <OjoButton
                      theme="lifeboat"
                      disabled={commandPending}
                      onClick={() =>
                        void dispatchCommand({ type: 'VOTE_TEAM', vote: 'APPROVE' })
                      }
                      tipTitle="赞成此队伍出征"
                      tipDesc="投出赞成白印：若全场赞成票严格过半，本支骑士小队即刻出发执行圣杯任务。"
                      icon={<WaxVoteSealIcon variant="approve" size={18} />}
                    >
                      赞成发车
                    </OjoButton>
                    <OjoButton
                      theme="walnut"
                      disabled={commandPending}
                      onClick={() =>
                        void dispatchCommand({ type: 'VOTE_TEAM', vote: 'REJECT' })
                      }
                      tipTitle="否决此队伍"
                      tipDesc="投出反对黑印：若未过半，队长顺延给下一位骑士且否决锤 +1（满 5 次红方胜）。"
                      icon={<WaxVoteSealIcon variant="reject" size={18} />}
                    >
                      否决队伍
                    </OjoButton>
                  </div>
                )}
              </div>
            )}

            {view.phase === 'QUEST_EXECUTION' && (
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-black text-amber-100">
                    圣杯骑士小队已启程！正在执行第 {view.currentQuestIndex + 1} 轮圣杯任务...
                  </div>
                  <div className="mt-1 text-xs text-indigo-200/80">
                    {actions?.canSubmitQuestCard
                      ? view.myAlignment === 'GOOD'
                        ? '身为蓝方忠臣，你必须守护圣杯投出【任务成功】！'
                        : '身为红方爪牙，你可暗中投出【暗算失败】破坏圣杯，或投【任务成功】隐藏身份！'
                      : '你未随队出征，或已完成暗投，正在等待圣杯开牌结果...'}
                  </div>
                </div>

                {actions?.canSubmitQuestCard && (
                  <div className="flex items-center gap-3">
                    <OjoButton
                      theme="avalon"
                      disabled={commandPending}
                      onClick={() =>
                        void dispatchCommand({ type: 'SUBMIT_QUEST_CARD', result: 'SUCCESS' })
                      }
                      tipTitle="投出【圣杯成功】"
                      tipDesc="为本轮圣杯任务献上一张神圣成功牌。"
                      icon={<HolyGrailIcon size={18} />}
                    >
                      圣杯成功
                    </OjoButton>
                    {actions.allowedQuestCards.includes('FAIL') && (
                      <OjoButton
                        theme="splendor"
                        disabled={commandPending}
                        onClick={() =>
                          void dispatchCommand({ type: 'SUBMIT_QUEST_CARD', result: 'FAIL' })
                        }
                        tipTitle="暗投【圣杯失败】"
                        tipDesc="红方专属：混入 1 张破坏失败牌（服务端洗混开牌，无人知道是谁投的！）。"
                        icon={<BrokenChaliceIcon size={18} />}
                      >
                        暗算失败
                      </OjoButton>
                    )}
                  </div>
                )}
              </div>
            )}

            {view.phase === 'EXCALIBUR_CHOICE' && (
              <div className="flex flex-wrap items-center justify-between gap-4">
                {actions?.canUseExcalibur ? (
                  <>
                    <div className="text-sm font-black text-amber-200">
                      <ExcaliburSwordIcon size={18} className="mr-1 inline" />
                      你持有【王者之剑】：请在上方点选 1 名同行队员偷看并反转他的任务牌，或直接收剑不改票
                    </div>
                    <div className="flex items-center gap-2.5">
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
                        tipDesc="秘密偷看该队员原牌并将之反转（成功↔失败）后再全桌洗混开牌！"
                        icon={<ExcaliburSwordIcon size={16} />}
                      >
                        挥剑反转所选队员
                      </OjoButton>
                      <button
                        type="button"
                        disabled={commandPending}
                        onClick={() =>
                          void dispatchCommand({ type: 'USE_EXCALIBUR', targetPlayerId: null })
                        }
                        {...tip('不使用王者之剑', '保持原状直接洗混并公开圣杯任务牌。', undefined, 'avalon')}
                        className="ticket-notch border border-white/30 bg-white/10 px-4 py-2 text-xs font-black text-white hover:bg-white/20"
                      >
                        收剑不动
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="w-full py-2 text-center text-sm font-bold text-indigo-100/85">
                    正在等待持剑骑士决定是否发动【王者之剑】...
                  </div>
                )}
              </div>
            )}

            {view.phase === 'LADY_OF_THE_LAKE' && (
              <div className="flex flex-wrap items-center justify-between gap-4">
                {actions?.canUseLadyOfLake ? (
                  <>
                    <div className="text-sm font-black text-sky-200">
                      <LadyOfLakeIcon size={18} className="mr-1 inline" />
                      你是【湖上夫人】持有者：请在上方点选 1 名尚未持过信物的玩家查验其真实阵营！
                    </div>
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
                      tipTitle="秘密查验该玩家阵营"
                      tipDesc="仅你会获知目标属于蓝方还是红方，随后湖上夫人信物将移交给他。"
                      icon={<LadyOfLakeIcon size={16} />}
                    >
                      查验阵营并移交信物
                    </OjoButton>
                  </>
                ) : (
                  <div className="w-full py-2 text-center text-sm font-bold text-sky-100/85">
                    正在等待【湖上夫人】持有者秘密查验阵营...
                  </div>
                )}
              </div>
            )}

            {view.phase === 'ASSASSINATE_MERLIN' && (
              <div className="flex flex-wrap items-center justify-between gap-4">
                {actions?.canAssassinate ? (
                  <>
                    <div className="text-sm font-black text-rose-200">
                      <AssassinDaggerIcon size={18} className="mr-1 inline" />
                      红方最后的机会！请在上方点选 1 名怀疑是【梅林】的骑士，一击刺杀逆转全局！
                    </div>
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
                      tipDesc="若目标是梅林则红方反败为胜；否则蓝方取得终局胜利！"
                      icon={<AssassinDaggerIcon size={16} />}
                    >
                      刺杀所选骑士
                    </OjoButton>
                  </>
                ) : (
                  <div className="w-full py-2 text-center text-sm font-bold text-rose-200">
                    蓝方已完成 3 项圣杯！暗影刺客正拔出匕首寻找【梅林】的踪迹...
                  </div>
                )}
              </div>
            )}

            {view.phase === 'FINISHED' && view.winReason && (
              <div className="flex flex-wrap items-center justify-between gap-3 py-1">
                <div className="flex items-center gap-2 text-sm font-black text-amber-200">
                  <Sparkles className="h-4 w-4 text-amber-300" />
                  <span>{WIN_REASON_LABEL[view.winReason]}</span>
                </div>
                <span className="ticket-notch bg-amber-400 px-3 py-1 text-xs font-black text-stone-950">
                  {view.winnerAlignment === 'GOOD' ? '蓝方 · 亚瑟阵营获胜' : '红方 · 莫德雷德获胜'}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Collapsible Vote History Panel */}
        {historyOpen && (
          <div className="rounded-2xl border border-amber-400/40 bg-[#060d24]/92 p-4 shadow-2xl">
            <div className="mb-2 flex items-center justify-between text-xs font-black text-amber-200">
              <span>圆桌历次发车投票公报</span>
              <button
                type="button"
                onClick={() => setHistoryOpen(false)}
                {...tip('收起投票公报', '关闭历轮投票详情面板。', undefined, 'avalon')}
                className="rounded p-1 hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {view.voteHistory.length === 0 ? (
              <div className="text-xs text-indigo-200/70">暂无已完成表决的组队记录。</div>
            ) : (
              <div className="grid max-h-40 grid-cols-1 gap-2 overflow-y-auto md:grid-cols-2">
                {view.voteHistory.map((h, idx) => (
                  <div
                    key={idx}
                    className="ticket-notch border border-white/15 bg-black/35 px-3 py-2 text-xs"
                  >
                    <div className="flex items-center justify-between font-black">
                      <span>
                        第 {h.questNumber} 轮 第 {h.attempt} 次发车（队长：
                        {view.players.find((p) => p.playerId === h.leaderId)?.name}）
                      </span>
                      <span className={h.approved ? 'text-emerald-300' : 'text-rose-300'}>
                        {h.approved ? '通过' : '否决'} ({h.approveCount}:{h.rejectCount})
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap gap-1.5 text-[10px]">
                      {view.players.map((p) => (
                        <span
                          key={p.playerId}
                          className={`rounded px-1.5 py-0.5 ${
                            h.votes[p.playerId] === 'APPROVE'
                              ? 'bg-sky-500/30 text-sky-100'
                              : 'bg-rose-500/30 text-rose-200'
                          }`}
                        >
                          {p.name}:{h.votes[p.playerId] === 'APPROVE' ? '赞' : '否'}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {/* ==================== BOTTOM BAR: PRESS-AND-HOLD ANTI-PEEK RELIQUARY ==================== */}
      <footer className="relative z-20 border-t border-amber-400/25 bg-[#050b1d]/92 px-4 py-3 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4">
          {isSpectator || !myRoleDef ? (
            <div className="flex items-center gap-2 text-xs font-bold text-indigo-200">
              <Users className="h-4 w-4 text-amber-300" />
              <span>当前处于观战席：禁止查看双方暗夜身份与私密查验记录</span>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onPointerDown={() => setPeekSecret(true)}
                onPointerUp={() => setPeekSecret(false)}
                onPointerLeave={() => setPeekSecret(false)}
                onPointerCancel={() => setPeekSecret(false)}
                {...tip(
                  '防偷窥暗夜秘卷（按住查看）',
                  '长按即可在下方揭示你的秘密角色、暗夜视野、湖上夫人查验与王者之剑记录，并在上方圆桌同步高亮你看到的人；松手立即收起防偷窥！',
                  '安全防窥',
                  'avalon',
                )}
                className={`ticket-notch flex items-center gap-2 border-2 px-4 py-2 text-xs font-black shadow-lg transition ${
                  peekSecret
                    ? 'border-amber-200 bg-amber-400 text-stone-950'
                    : 'border-amber-400/70 bg-[#172554] text-amber-100 hover:bg-[#1e3a8a]'
                }`}
              >
                {peekSecret ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                <span>{peekSecret ? '正在密览暗夜档案（松手收起）' : '按住查看我的身份与暗夜情报'}</span>
              </button>

              {peekSecret ? (
                <div className="flex flex-wrap items-center gap-3">
                  <div className="ticket-notch flex items-center gap-2 border border-amber-300/70 bg-[#0d193d] px-3 py-1.5 text-xs font-black">
                    <img
                      src={myRoleDef.portrait}
                      alt={myRoleDef.name}
                      className="h-8 w-8 rounded-md border border-amber-300 object-cover"
                    />
                    <span className={myRoleDef.alignment === 'EVIL' ? 'text-rose-300' : 'text-sky-200'}>
                      {myRoleDef.name}（{myRoleDef.alignment === 'EVIL' ? '红方' : '蓝方'}）
                    </span>
                  </div>

                  {view.myVision.map((vis) => (
                    <span
                      key={vis.playerId}
                      className="ticket-notch border border-rose-300/60 bg-rose-950/80 px-2.5 py-1 text-[11px] font-black text-rose-100"
                    >
                      #{vis.seatIndex + 1} {vis.playerName} · {vis.label}
                    </span>
                  ))}

                  {view.myLadyChecks.map((chk, idx) => (
                    <span
                      key={idx}
                      className="ticket-notch border border-sky-300/60 bg-sky-950/80 px-2.5 py-1 text-[11px] font-black text-sky-100"
                    >
                      湖上查验 {chk.targetName}：{chk.alignment === 'GOOD' ? '蓝方好人' : '红方坏人'}
                    </span>
                  ))}

                  {view.myExcaliburPeeks.map((pk, idx) => (
                    <span
                      key={idx}
                      className="ticket-notch border border-amber-300/60 bg-amber-950/80 px-2.5 py-1 text-[11px] font-black text-amber-100"
                    >
                      圣剑偷看 {pk.targetName}：{pk.originalCard === 'FAIL' ? '原失败→改成功' : '原成功→改失败'}
                    </span>
                  ))}
                </div>
              ) : (
                <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-200/75">
                  <Lock className="h-3.5 w-3.5 text-amber-300/75" />
                  <span>身份圣匣已上锁防窥 · 按住左侧按钮或点右下角可回看开局档案</span>
                </div>
              )}
            </div>
          )}

          <div className="text-[11px] font-mono font-bold text-amber-200/65">
            SEQ #{view.seq} · {view.players.length}P
          </div>
        </div>
      </footer>
    </div>
  );
}
