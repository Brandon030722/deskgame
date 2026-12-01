import {
  AVALON_BALANCE_TABLE,
  AVALON_DLCS,
  AVALON_ROLE_BY_ID,
  AvalonCommandSchema,
  ErrorCode,
  type AvalonAvailableActions,
  type AvalonCommand,
  type AvalonDlcId,
  type AvalonDomainEvent,
  type AvalonPlayerPublicSeat,
  type AvalonPlayerView,
  type AvalonQuestCard,
  type AvalonQuestPublicRecord,
  type AvalonRoleId,
  type AvalonVisionEntry,
  type AvalonVoteChoice,
  type MatchSummary,
  type PendingInteraction,
} from '@deskgame/shared';
import type {
  ApplyResult,
  GamePlayerSetup,
  IGameModule,
  SeededRNG,
  ValidationResult,
} from '../../engine/index.js';
import { hasAvalonDlc, type AvalonFullPlayer, type AvalonFullState } from './state.js';

const VALID_DLC_IDS = new Set<string>(AVALON_DLCS.map((d) => d.dlcId));

function parseEnabledDlcs(options: Record<string, unknown>): AvalonDlcId[] {
  const raw = Array.isArray(options?.enabledDlcs) ? options.enabledDlcs : [];
  return Array.from(
    new Set(raw.filter((id): id is AvalonDlcId => typeof id === 'string' && VALID_DLC_IDS.has(id))),
  );
}

function buildRolePool(playerCount: number, enabledDlcs: readonly AvalonDlcId[]): {
  pool: AvalonRoleId[];
  assassinRole: AvalonRoleId;
} {
  const spec = AVALON_BALANCE_TABLE[playerCount];
  if (!spec) {
    throw new Error(`阿瓦隆仅支持 5 至 10 名玩家，当前人数：${playerCount}`);
  }

  const hasPercivalMorgana = enabledDlcs.includes('percival_morgana');
  const hasMordredOberon = enabledDlcs.includes('mordred_oberon');

  const goodRoles: AvalonRoleId[] = ['merlin'];
  if (hasPercivalMorgana) {
    goodRoles.push('percival');
  }
  while (goodRoles.length < spec.good) {
    goodRoles.push('loyal_servant');
  }

  const evilRoles: AvalonRoleId[] = [];
  let assassinRole: AvalonRoleId = 'assassin';

  if (hasPercivalMorgana && hasMordredOberon) {
    if (spec.evil === 2) {
      evilRoles.push('morgana', 'mordred');
      assassinRole = 'morgana';
    } else if (spec.evil === 3) {
      evilRoles.push('assassin', 'morgana', 'mordred');
    } else {
      evilRoles.push('assassin', 'morgana', 'mordred', 'oberon');
    }
  } else if (hasPercivalMorgana) {
    evilRoles.push('assassin', 'morgana');
  } else if (hasMordredOberon) {
    if (spec.evil === 2) {
      evilRoles.push('assassin', 'mordred');
    } else {
      evilRoles.push('assassin', 'mordred', 'oberon');
    }
  } else {
    evilRoles.push('assassin');
  }

  while (evilRoles.length < spec.evil) {
    evilRoles.push('minion');
  }

  return {
    pool: [...goodRoles, ...evilRoles],
    assassinRole,
  };
}

function computeNightVisionForPlayer(
  state: Readonly<AvalonFullState>,
  viewer: AvalonFullPlayer,
): AvalonVisionEntry[] {
  const others = state.players
    .filter((p) => p.id !== viewer.id)
    .sort((a, b) => a.seatIndex - b.seatIndex);

  if (viewer.role === 'merlin') {
    return others
      .filter((p) => p.alignment === 'EVIL' && p.role !== 'mordred')
      .map((p) => ({
        playerId: p.id,
        playerName: p.name,
        seatIndex: p.seatIndex,
        tag: 'EVIL_ALLY',
        label: '邪恶阵营',
      }));
  }

  if (viewer.role === 'percival') {
    return others
      .filter((p) => p.role === 'merlin' || p.role === 'morgana')
      .map((p) => ({
        playerId: p.id,
        playerName: p.name,
        seatIndex: p.seatIndex,
        tag: 'MYSTIC_PAIR',
        label: '疑似梅林',
      }));
  }

  if (viewer.alignment === 'EVIL' && viewer.role !== 'oberon') {
    return others
      .filter((p) => p.alignment === 'EVIL' && p.role !== 'oberon')
      .map((p) => ({
        playerId: p.id,
        playerName: p.name,
        seatIndex: p.seatIndex,
        tag: 'EVIL_ALLY',
        label: '红方同伴',
      }));
  }

  return [];
}

function makePendingInteraction(
  phase: AvalonFullState['phase'],
  state: Pick<
    AvalonFullState,
    | 'players'
    | 'leaderIndex'
    | 'proposedTeamIds'
    | 'excaliburHolderId'
    | 'ladyHolderId'
    | 'assassinPlayerId'
    | 'pendingVotes'
    | 'pendingQuestCards'
    | 'currentQuestIndex'
    | 'voteTrack'
  >,
): PendingInteraction {
  switch (phase) {
    case 'TEAM_PROPOSAL': {
      const leader = state.players[state.leaderIndex];
      return {
        phase,
        expectedActors: [leader.id],
        kind: 'TURN_ACTION',
        context: { questNumber: state.currentQuestIndex + 1, voteTrack: state.voteTrack, leaderId: leader.id },
      };
    }
    case 'TEAM_VOTE': {
      const remaining = state.players
        .filter((p) => !(p.id in state.pendingVotes))
        .map((p) => p.id);
      return {
        phase,
        expectedActors: remaining,
        kind: 'MULTI_VOTE',
        context: { questNumber: state.currentQuestIndex + 1, voteTrack: state.voteTrack },
      };
    }
    case 'QUEST_EXECUTION': {
      const remaining = state.proposedTeamIds.filter((id) => !(id in state.pendingQuestCards));
      return {
        phase,
        expectedActors: remaining,
        kind: 'MULTI_VOTE',
        context: { questNumber: state.currentQuestIndex + 1 },
      };
    }
    case 'EXCALIBUR_CHOICE':
      return {
        phase,
        expectedActors: state.excaliburHolderId ? [state.excaliburHolderId] : [],
        kind: 'FORCED_CHOICE',
        context: { questNumber: state.currentQuestIndex + 1 },
      };
    case 'LADY_OF_THE_LAKE':
      return {
        phase,
        expectedActors: state.ladyHolderId ? [state.ladyHolderId] : [],
        kind: 'FORCED_CHOICE',
        context: { questNumber: state.currentQuestIndex },
      };
    case 'ASSASSINATE_MERLIN':
      return {
        phase,
        expectedActors: [state.assassinPlayerId],
        kind: 'FORCED_CHOICE',
        context: {},
      };
    case 'FINISHED':
      return {
        phase,
        expectedActors: [],
        kind: 'FORCED_CHOICE',
        context: {},
      };
  }
}

function getEligibleLadyTargets(state: Readonly<AvalonFullState>): string[] {
  return state.players
    .filter((p) => p.id !== state.ladyHolderId && !state.pastLadyHolders.includes(p.id))
    .map((p) => p.id);
}

function resolveCurrentQuestAndAdvance(
  state: AvalonFullState,
  rng: SeededRNG,
  events: AvalonDomainEvent[],
): void {
  const qIdx = state.currentQuestIndex;
  const quest = state.quests[qIdx];
  const rawCards = state.proposedTeamIds.map((id) => state.pendingQuestCards[id] ?? 'SUCCESS');
  const shuffledCards = rng.shuffle(rawCards);
  const successCount = shuffledCards.filter((c) => c === 'SUCCESS').length;
  const failCount = shuffledCards.filter((c) => c === 'FAIL').length;
  const succeeded = failCount < (quest.requiresTwoFails ? 2 : 1);

  quest.status = succeeded ? 'SUCCEEDED' : 'FAILED';
  quest.revealedCards = shuffledCards;
  quest.successCount = successCount;
  quest.failCount = failCount;
  quest.leaderId = state.players[state.leaderIndex].id;
  quest.teamIds = [...state.proposedTeamIds];
  quest.excaliburHolderId = state.excaliburHolderId;

  // Purge per-player quest cards immediately after shuffling so authorship never persists
  state.pendingQuestCards = {};

  events.push({
    type: 'QUEST_RESOLVED',
    questNumber: quest.questNumber,
    succeeded,
    successCount,
    failCount,
    revealedCards: [...shuffledCards],
  });

  const totalSucceeded = state.quests.filter((q) => q.status === 'SUCCEEDED').length;
  const totalFailed = state.quests.filter((q) => q.status === 'FAILED').length;

  if (totalFailed >= 3) {
    state.phase = 'FINISHED';
    state.winnerAlignment = 'EVIL';
    state.winReason = 'THREE_QUESTS_FAILED';
    state.winnerIds = state.players.filter((p) => p.alignment === 'EVIL').map((p) => p.id);
    state.pendingInteraction = makePendingInteraction('FINISHED', state);
    events.push({
      type: 'GAME_FINISHED',
      winnerAlignment: 'EVIL',
      winReason: 'THREE_QUESTS_FAILED',
      winnerIds: [...state.winnerIds],
    });
    return;
  }

  if (totalSucceeded >= 3) {
    state.phase = 'ASSASSINATE_MERLIN';
    state.proposedTeamIds = [];
    state.excaliburHolderId = null;
    state.pendingInteraction = makePendingInteraction('ASSASSINATE_MERLIN', state);
    return;
  }

  // Advance to next quest
  state.leaderIndex = (state.leaderIndex + 1) % state.players.length;
  state.currentQuestIndex = qIdx + 1;
  state.quests[state.currentQuestIndex].status = 'ACTIVE';
  state.voteTrack = 0;
  state.proposedTeamIds = [];
  state.excaliburHolderId = null;

  const shouldTriggerLady =
    hasAvalonDlc(state, 'lady_of_the_lake') &&
    quest.questNumber >= 2 &&
    quest.questNumber <= 4 &&
    state.ladyHolderId !== null &&
    getEligibleLadyTargets(state).length > 0;

  state.phase = shouldTriggerLady ? 'LADY_OF_THE_LAKE' : 'TEAM_PROPOSAL';
  state.pendingInteraction = makePendingInteraction(state.phase, state);
}

function buildAvailableActions(
  state: Readonly<AvalonFullState>,
  playerId: string,
): AvalonAvailableActions | null {
  const player = state.players.find((p) => p.id === playerId);
  if (!player || state.phase === 'FINISHED') return null;

  const currentQuest = state.quests[state.currentQuestIndex];
  const isExpected = state.pendingInteraction.expectedActors.includes(playerId);

  const canProposeTeam = state.phase === 'TEAM_PROPOSAL' && isExpected;
  const canVoteTeam = state.phase === 'TEAM_VOTE' && isExpected;
  const canSubmitQuestCard = state.phase === 'QUEST_EXECUTION' && isExpected;
  const canUseExcalibur = state.phase === 'EXCALIBUR_CHOICE' && isExpected;
  const canUseLadyOfLake = state.phase === 'LADY_OF_THE_LAKE' && isExpected;
  const canAssassinate = state.phase === 'ASSASSINATE_MERLIN' && isExpected;

  const allowedQuestCards: AvalonQuestCard[] = canSubmitQuestCard
    ? player.alignment === 'GOOD'
      ? ['SUCCESS']
      : ['SUCCESS', 'FAIL']
    : [];

  const excaliburTargetIds = canUseExcalibur
    ? state.proposedTeamIds.filter((id) => id !== playerId)
    : [];

  const ladyTargetIds = canUseLadyOfLake ? getEligibleLadyTargets(state) : [];

  const assassinateTargetIds = canAssassinate
    ? state.players.filter((p) => p.id !== playerId).map((p) => p.id)
    : [];

  return {
    canProposeTeam,
    requiredTeamSize: currentQuest?.requiredTeamSize ?? 0,
    requiresExcaliburAssignment: canProposeTeam && hasAvalonDlc(state, 'excalibur'),
    canVoteTeam,
    canSubmitQuestCard,
    allowedQuestCards,
    canUseExcalibur,
    excaliburTargetIds,
    canUseLadyOfLake,
    ladyTargetIds,
    canAssassinate,
    assassinateTargetIds,
  };
}

export const avalonModule: IGameModule<
  AvalonFullState,
  AvalonCommand,
  AvalonPlayerView,
  AvalonDomainEvent
> = {
  metadata: {
    gameId: 'avalon',
    name: '阿瓦隆',
    minPlayers: 5,
    maxPlayers: 10,
    estimatedMinutes: 30,
    description:
      '亚瑟王圣杯阵营推理经典（5至10人）：蓝方好人隐秘护主、红方奸邪暗夜潜伏，历经五轮圆桌发车投票与梅林末日刺杀。',
    availableDlcs: AVALON_DLCS,
  },
  commandSchema: AvalonCommandSchema,

  validateDlcSelection(enabledDlcs: readonly string[]): ValidationResult {
    for (const dlc of enabledDlcs) {
      if (!VALID_DLC_IDS.has(dlc)) {
        return {
          valid: false,
          errorCode: ErrorCode.INVALID_DLC_CONFIG,
          errorMessage: `阿瓦隆不支持未知扩展：${dlc}`,
        };
      }
    }
    return { valid: true };
  },

  setupGame(
    players: GamePlayerSetup[],
    options: Record<string, unknown>,
    rng: SeededRNG,
  ): AvalonFullState {
    if (players.length < 5 || players.length > 10) {
      throw new Error(`阿瓦隆人数必须为 5 至 10 人，当前：${players.length}`);
    }

    const enabledDlcs = parseEnabledDlcs(options);
    const spec = AVALON_BALANCE_TABLE[players.length];
    const { pool, assassinRole } = buildRolePool(players.length, enabledDlcs);
    const shuffledRoles = rng.shuffle(pool);
    const sortedPlayers = [...players].sort((a, b) => a.seatIndex - b.seatIndex);

    const fullPlayers: AvalonFullPlayer[] = sortedPlayers.map((p, idx) => {
      const role = shuffledRoles[idx];
      const def = AVALON_ROLE_BY_ID[role];
      return {
        id: p.id,
        name: p.name,
        seatIndex: idx,
        role,
        alignment: def.alignment,
      };
    });

    const assassinPlayer =
      fullPlayers.find((p) => p.role === assassinRole) ??
      fullPlayers.find((p) => p.alignment === 'EVIL')!;

    const initialLeaderIndex = rng.nextInt(0, fullPlayers.length - 1);
    const ladyHolderId = enabledDlcs.includes('lady_of_the_lake')
      ? fullPlayers[(initialLeaderIndex - 1 + fullPlayers.length) % fullPlayers.length].id
      : null;

    const quests: AvalonQuestPublicRecord[] = spec.questTeamSizes.map((size, idx) => ({
      questNumber: idx + 1,
      requiredTeamSize: size,
      requiresTwoFails: idx === 3 && spec.quest4RequiresTwoFails,
      status: idx === 0 ? 'ACTIVE' : 'PENDING',
      revealedCards: [],
      successCount: 0,
      failCount: 0,
      leaderId: null,
      teamIds: [],
      excaliburHolderId: null,
      excaliburUsedOn: null,
    }));

    const state: AvalonFullState = {
      gameId: 'avalon',
      seq: 0,
      rngSeed: rng.getSeed(),
      rngCursor: rng.getCursor(),
      enabledDlcs,
      phase: 'TEAM_PROPOSAL',
      pendingInteraction: {
        phase: 'TEAM_PROPOSAL',
        expectedActors: [fullPlayers[initialLeaderIndex].id],
        kind: 'TURN_ACTION',
        context: { questNumber: 1, voteTrack: 0, leaderId: fullPlayers[initialLeaderIndex].id },
      },
      players: fullPlayers,
      rolePool: [...pool],
      assassinPlayerId: assassinPlayer.id,
      currentQuestIndex: 0,
      voteTrack: 0,
      leaderIndex: initialLeaderIndex,
      proposedTeamIds: [],
      excaliburHolderId: null,
      pendingVotes: {},
      pendingQuestCards: {},
      quests,
      voteHistory: [],
      ladyHolderId,
      pastLadyHolders: ladyHolderId ? [ladyHolderId] : [],
      ladyHistory: [],
      privateLadyChecks: {},
      privateExcaliburPeeks: {},
      assassinatedPlayerId: null,
      winnerAlignment: null,
      winReason: null,
      winnerIds: [],
    };

    return state;
  },

  validateCommand(
    state: Readonly<AvalonFullState>,
    actorId: string,
    command: AvalonCommand,
  ): ValidationResult {
    if (state.phase === 'FINISHED') {
      return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '本局阿瓦隆已结算结束' };
    }
    if (!state.pendingInteraction.expectedActors.includes(actorId)) {
      return { valid: false, errorCode: ErrorCode.NOT_YOUR_TURN, errorMessage: '当前不是你的响应窗口' };
    }

    const actor = state.players.find((p) => p.id === actorId);
    if (!actor) {
      return { valid: false, errorCode: ErrorCode.NOT_IN_ROOM, errorMessage: '你不在当前牌桌席位中' };
    }

    switch (command.type) {
      case 'PROPOSE_TEAM': {
        if (state.phase !== 'TEAM_PROPOSAL') {
          return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '当前不在队长组队阶段' };
        }
        const quest = state.quests[state.currentQuestIndex];
        const uniqueIds = new Set(command.teamIds);
        if (uniqueIds.size !== command.teamIds.length || command.teamIds.length !== quest.requiredTeamSize) {
          return {
            valid: false,
            errorCode: ErrorCode.RULE_VIOLATION,
            errorMessage: `第 ${quest.questNumber} 轮圣杯任务需要恰好选出 ${quest.requiredTeamSize} 名不重复出征骑士`,
          };
        }
        const playerIdSet = new Set(state.players.map((p) => p.id));
        if (!command.teamIds.every((id) => playerIdSet.has(id))) {
          return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '队伍中包含无效玩家' };
        }
        if (hasAvalonDlc(state, 'excalibur')) {
          if (
            !command.excaliburHolderId ||
            !uniqueIds.has(command.excaliburHolderId) ||
            command.excaliburHolderId === actorId
          ) {
            return {
              valid: false,
              errorCode: ErrorCode.RULE_VIOLATION,
              errorMessage: '启用王者之剑扩展时，必须将圣剑授予除队长外的 1 名出征队员',
            };
          }
        }
        return { valid: true };
      }

      case 'VOTE_TEAM': {
        if (state.phase !== 'TEAM_VOTE') {
          return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '当前不在圆桌表决阶段' };
        }
        if (actorId in state.pendingVotes) {
          return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '你已完成本轮投票表态' };
        }
        return { valid: true };
      }

      case 'SUBMIT_QUEST_CARD': {
        if (state.phase !== 'QUEST_EXECUTION') {
          return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '当前不在执行圣杯任务阶段' };
        }
        if (!state.proposedTeamIds.includes(actorId) || actorId in state.pendingQuestCards) {
          return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '你不需再提交任务卡' };
        }
        if (actor.alignment === 'GOOD' && command.result === 'FAIL') {
          return {
            valid: false,
            errorCode: ErrorCode.RULE_VIOLATION,
            errorMessage: '蓝方亚瑟阵营只能投出【任务成功】牌',
          };
        }
        return { valid: true };
      }

      case 'USE_EXCALIBUR': {
        if (state.phase !== 'EXCALIBUR_CHOICE') {
          return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '当前不在王者之剑裁决阶段' };
        }
        if (command.targetPlayerId !== null) {
          if (
            !state.proposedTeamIds.includes(command.targetPlayerId) ||
            command.targetPlayerId === actorId
          ) {
            return {
              valid: false,
              errorCode: ErrorCode.RULE_VIOLATION,
              errorMessage: '只能对本次同行的另一名出征队员使用王者之剑',
            };
          }
        }
        return { valid: true };
      }

      case 'USE_LADY_OF_LAKE': {
        if (state.phase !== 'LADY_OF_THE_LAKE') {
          return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '当前不在湖上夫人查验阶段' };
        }
        const eligible = getEligibleLadyTargets(state);
        if (!eligible.includes(command.targetPlayerId)) {
          return {
            valid: false,
            errorCode: ErrorCode.RULE_VIOLATION,
            errorMessage: '必须选择 1 名尚未持有过湖上夫人的玩家进行查验',
          };
        }
        return { valid: true };
      }

      case 'ASSASSINATE': {
        if (state.phase !== 'ASSASSINATE_MERLIN') {
          return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '当前不在刺客刺杀梅林阶段' };
        }
        const target = state.players.find((p) => p.id === command.targetPlayerId);
        if (!target || target.id === actorId) {
          return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '刺杀目标无效' };
        }
        return { valid: true };
      }
    }
  },

  applyCommand(
    state: Readonly<AvalonFullState>,
    actorId: string,
    command: AvalonCommand,
    rng: SeededRNG,
  ): ApplyResult<AvalonFullState, AvalonDomainEvent> {
    const next: AvalonFullState = structuredClone(state);
    next.seq += 1;
    const events: AvalonDomainEvent[] = [];

    switch (command.type) {
      case 'PROPOSE_TEAM': {
        const quest = next.quests[next.currentQuestIndex];
        next.proposedTeamIds = [...command.teamIds];
        next.excaliburHolderId = hasAvalonDlc(next, 'excalibur')
          ? (command.excaliburHolderId ?? null)
          : null;
        next.pendingVotes = {};
        next.phase = 'TEAM_VOTE';
        next.pendingInteraction = makePendingInteraction('TEAM_VOTE', next);
        events.push({
          type: 'TEAM_PROPOSED',
          questNumber: quest.questNumber,
          attempt: next.voteTrack + 1,
          leaderId: actorId,
          teamIds: [...next.proposedTeamIds],
          excaliburHolderId: next.excaliburHolderId,
        });
        break;
      }

      case 'VOTE_TEAM': {
        next.pendingVotes[actorId] = command.vote;
        const votedCount = Object.keys(next.pendingVotes).length;
        events.push({
          type: 'TEAM_VOTE_CAST',
          playerId: actorId,
          votedCount,
          totalCount: next.players.length,
        });

        if (votedCount < next.players.length) {
          next.pendingInteraction = makePendingInteraction('TEAM_VOTE', next);
          break;
        }

        const votesSnapshot: Record<string, AvalonVoteChoice> = { ...next.pendingVotes };
        const approveCount = Object.values(votesSnapshot).filter((v) => v === 'APPROVE').length;
        const rejectCount = next.players.length - approveCount;
        const approved = approveCount > next.players.length / 2;
        const quest = next.quests[next.currentQuestIndex];

        next.voteHistory.push({
          questNumber: quest.questNumber,
          attempt: next.voteTrack + 1,
          leaderId: next.players[next.leaderIndex].id,
          teamIds: [...next.proposedTeamIds],
          excaliburHolderId: next.excaliburHolderId,
          votes: votesSnapshot,
          approved,
          approveCount,
          rejectCount,
        });
        next.pendingVotes = {};

        if (approved) {
          next.voteTrack = 0;
          next.pendingQuestCards = {};
          next.phase = 'QUEST_EXECUTION';
          next.pendingInteraction = makePendingInteraction('QUEST_EXECUTION', next);
          events.push({
            type: 'TEAM_VOTE_RESOLVED',
            questNumber: quest.questNumber,
            attempt: next.voteHistory[next.voteHistory.length - 1].attempt,
            approved: true,
            approveCount,
            rejectCount,
            voteTrack: 0,
          });
        } else {
          next.voteTrack += 1;
          events.push({
            type: 'TEAM_VOTE_RESOLVED',
            questNumber: quest.questNumber,
            attempt: next.voteHistory[next.voteHistory.length - 1].attempt,
            approved: false,
            approveCount,
            rejectCount,
            voteTrack: next.voteTrack,
          });

          if (next.voteTrack >= 5) {
            next.phase = 'FINISHED';
            next.winnerAlignment = 'EVIL';
            next.winReason = 'FIVE_REJECTIONS';
            next.winnerIds = next.players.filter((p) => p.alignment === 'EVIL').map((p) => p.id);
            next.proposedTeamIds = [];
            next.excaliburHolderId = null;
            next.pendingInteraction = makePendingInteraction('FINISHED', next);
            events.push({
              type: 'GAME_FINISHED',
              winnerAlignment: 'EVIL',
              winReason: 'FIVE_REJECTIONS',
              winnerIds: [...next.winnerIds],
            });
          } else {
            next.leaderIndex = (next.leaderIndex + 1) % next.players.length;
            next.proposedTeamIds = [];
            next.excaliburHolderId = null;
            next.phase = 'TEAM_PROPOSAL';
            next.pendingInteraction = makePendingInteraction('TEAM_PROPOSAL', next);
          }
        }
        break;
      }

      case 'SUBMIT_QUEST_CARD': {
        next.pendingQuestCards[actorId] = command.result;
        const submittedCount = Object.keys(next.pendingQuestCards).length;
        const quest = next.quests[next.currentQuestIndex];
        events.push({
          type: 'QUEST_CARD_SUBMITTED',
          questNumber: quest.questNumber,
          submittedCount,
          totalCount: next.proposedTeamIds.length,
        });

        if (submittedCount < next.proposedTeamIds.length) {
          next.pendingInteraction = makePendingInteraction('QUEST_EXECUTION', next);
          break;
        }

        if (hasAvalonDlc(next, 'excalibur') && next.excaliburHolderId) {
          next.phase = 'EXCALIBUR_CHOICE';
          next.pendingInteraction = makePendingInteraction('EXCALIBUR_CHOICE', next);
        } else {
          resolveCurrentQuestAndAdvance(next, rng, events);
        }
        break;
      }

      case 'USE_EXCALIBUR': {
        const quest = next.quests[next.currentQuestIndex];
        if (command.targetPlayerId) {
          const targetPlayer = next.players.find((p) => p.id === command.targetPlayerId)!;
          const originalCard = next.pendingQuestCards[command.targetPlayerId] ?? 'SUCCESS';
          const flippedToCard: AvalonQuestCard = originalCard === 'SUCCESS' ? 'FAIL' : 'SUCCESS';
          next.pendingQuestCards[command.targetPlayerId] = flippedToCard;
          quest.excaliburUsedOn = command.targetPlayerId;
          if (!next.privateExcaliburPeeks[actorId]) {
            next.privateExcaliburPeeks[actorId] = [];
          }
          next.privateExcaliburPeeks[actorId].push({
            questNumber: quest.questNumber,
            targetPlayerId: targetPlayer.id,
            targetName: targetPlayer.name,
            originalCard,
            flippedToCard,
          });
        }
        events.push({
          type: 'EXCALIBUR_RESOLVED',
          questNumber: quest.questNumber,
          holderId: actorId,
          swapped: command.targetPlayerId !== null,
          targetPlayerId: command.targetPlayerId,
        });
        resolveCurrentQuestAndAdvance(next, rng, events);
        break;
      }

      case 'USE_LADY_OF_LAKE': {
        const target = next.players.find((p) => p.id === command.targetPlayerId)!;
        const inspectedQuestNumber = next.quests[next.currentQuestIndex - 1]?.questNumber ?? 2;
        if (!next.privateLadyChecks[actorId]) {
          next.privateLadyChecks[actorId] = [];
        }
        next.privateLadyChecks[actorId].push({
          questNumber: inspectedQuestNumber,
          targetPlayerId: target.id,
          targetName: target.name,
          alignment: target.alignment,
        });
        next.ladyHistory.push({
          questNumber: inspectedQuestNumber,
          fromPlayerId: actorId,
          targetPlayerId: target.id,
        });
        next.ladyHolderId = target.id;
        next.pastLadyHolders.push(target.id);
        next.phase = 'TEAM_PROPOSAL';
        next.pendingInteraction = makePendingInteraction('TEAM_PROPOSAL', next);
        events.push({
          type: 'LADY_INSPECTED',
          questNumber: inspectedQuestNumber,
          fromPlayerId: actorId,
          targetPlayerId: target.id,
        });
        break;
      }

      case 'ASSASSINATE': {
        const target = next.players.find((p) => p.id === command.targetPlayerId)!;
        const hitMerlin = target.role === 'merlin';
        next.assassinatedPlayerId = target.id;
        next.phase = 'FINISHED';
        next.winnerAlignment = hitMerlin ? 'EVIL' : 'GOOD';
        next.winReason = hitMerlin ? 'MERLIN_ASSASSINATED' : 'THREE_QUESTS_SUCCEEDED';
        next.winnerIds = next.players
          .filter((p) => p.alignment === next.winnerAlignment)
          .map((p) => p.id);
        next.pendingInteraction = makePendingInteraction('FINISHED', next);

        events.push({
          type: 'ASSASSINATION_RESOLVED',
          assassinId: actorId,
          targetPlayerId: target.id,
          hitMerlin,
        });
        events.push({
          type: 'GAME_FINISHED',
          winnerAlignment: next.winnerAlignment,
          winReason: next.winReason,
          winnerIds: [...next.winnerIds],
        });
        break;
      }
    }

    next.rngCursor = rng.getCursor();
    return { nextState: next, events };
  },

  projectViewForPlayer(state: Readonly<AvalonFullState>, playerId: string): AvalonPlayerView {
    const viewer = state.players.find((p) => p.id === playerId) ?? null;
    const isFinished = state.phase === 'FINISHED';
    const leaderId = state.players[state.leaderIndex].id;

    const seats: AvalonPlayerPublicSeat[] = state.players
      .slice()
      .sort((a, b) => a.seatIndex - b.seatIndex)
      .map((p) => ({
        playerId: p.id,
        name: p.name,
        seatIndex: p.seatIndex,
        isLeader: p.id === leaderId,
        onProposedTeam: state.proposedTeamIds.includes(p.id),
        hasExcalibur: state.excaliburHolderId === p.id,
        hasLadyOfLake: state.ladyHolderId === p.id,
        hadLadyOfLake: state.pastLadyHolders.includes(p.id),
        hasVotedTeam: p.id in state.pendingVotes,
        hasSubmittedQuest: p.id in state.pendingQuestCards,
        isDesignatedAssassin:
          (isFinished || (state.phase === 'ASSASSINATE_MERLIN' && playerId === state.assassinPlayerId)) &&
          p.id === state.assassinPlayerId,
        revealedRole: isFinished ? p.role : p.id === playerId ? p.role : null,
        revealedAlignment: isFinished ? p.alignment : p.id === playerId ? p.alignment : null,
      }));

    return {
      gameId: 'avalon',
      seq: state.seq,
      enabledDlcs: [...state.enabledDlcs],
      phase: state.phase,
      myPlayerId: viewer ? viewer.id : null,
      myRole: viewer ? viewer.role : null,
      myAlignment: viewer ? viewer.alignment : null,
      myIsDesignatedAssassin: viewer ? viewer.id === state.assassinPlayerId : false,
      myVision: viewer ? computeNightVisionForPlayer(state, viewer) : [],
      myLadyChecks: viewer ? structuredClone(state.privateLadyChecks[viewer.id] ?? []) : [],
      myExcaliburPeeks: viewer ? structuredClone(state.privateExcaliburPeeks[viewer.id] ?? []) : [],
      rolePool: [...state.rolePool],
      currentQuestIndex: state.currentQuestIndex,
      voteTrack: state.voteTrack,
      leaderId,
      proposedTeamIds: [...state.proposedTeamIds],
      excaliburHolderId: state.excaliburHolderId,
      ladyHolderId: state.ladyHolderId,
      pastLadyHolders: [...state.pastLadyHolders],
      assassinatedPlayerId: state.assassinatedPlayerId,
      winnerAlignment: state.winnerAlignment,
      winReason: state.winReason,
      winnerIds: [...state.winnerIds],
      players: seats,
      quests: structuredClone(state.quests),
      voteHistory: structuredClone(state.voteHistory),
      ladyHistory: structuredClone(state.ladyHistory),
      pendingInteraction: structuredClone(state.pendingInteraction),
      availableActions: viewer ? buildAvailableActions(state, viewer.id) : null,
    };
  },

  projectViewForSpectator(state: Readonly<AvalonFullState>): AvalonPlayerView {
    return this.projectViewForPlayer(state, '__spectator__');
  },

  extractMatchResult(state: Readonly<AvalonFullState>): MatchSummary | null {
    if (state.phase !== 'FINISHED' || !state.winnerAlignment) return null;

    const rankings = state.players
      .slice()
      .sort((a, b) => {
        const aWin = a.alignment === state.winnerAlignment ? 1 : 0;
        const bWin = b.alignment === state.winnerAlignment ? 1 : 0;
        if (bWin !== aWin) return bWin - aWin;
        return a.seatIndex - b.seatIndex;
      })
      .map((p) => {
        const won = p.alignment === state.winnerAlignment;
        const def = AVALON_ROLE_BY_ID[p.role];
        return {
          playerId: p.id,
          nickname: p.name,
          rank: won ? 1 : 2,
          score: won ? 10 : 0,
          breakdown: {
            身份: def.name,
            阵营: p.alignment === 'GOOD' ? '蓝方·亚瑟阵营' : '红方·莫德雷德',
            结局: won ? '阵营胜利' : '阵营落败',
          },
        };
      });

    const completedQuests = state.quests.filter(
      (q) => q.status === 'SUCCEEDED' || q.status === 'FAILED',
    ).length;

    return {
      gameId: 'avalon',
      winnerIds: [...state.winnerIds],
      rankings,
      totalTurnsOrDays: Math.max(1, completedQuests),
    };
  },
};
