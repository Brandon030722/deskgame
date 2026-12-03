import {
  createFengshengDeck,
  ErrorCode,
  FENGSHENG_ACTION_META,
  FENGSHENG_CHARACTER_BY_ID,
  FENGSHENG_CHARACTERS,
  FENGSHENG_DLCS,
  FENGSHENG_FACTION_META,
  FengshengCommandSchema,
  getFengshengFactionsForPlayerCount,
  type FengshengAvailableActions,
  type FengshengCard,
  type FengshengCommand,
  type FengshengDlcId,
  type FengshengDomainEvent,
  type FengshengFaction,
  type FengshengInTransitIntel,
  type FengshengPlayerView,
  type MatchSummary,
  type PendingInteraction,
  type PlayerRankEntry,
} from '@deskgame/shared';
import type {
  ApplyResult,
  GamePlayerSetup,
  IGameModule,
  SeededRNG,
  ValidationResult,
} from '../../engine/types.js';
import type { FengshengFullState, FengshengPlayerState } from './state.js';

function cloneState(state: FengshengFullState): FengshengFullState {
  return structuredClone(state);
}

function getPlayer(
  state: FengshengFullState,
  playerId: string,
): FengshengPlayerState | undefined {
  return state.players.find((p) => p.id === playerId);
}

function getAlivePlayers(state: FengshengFullState): FengshengPlayerState[] {
  return state.players.filter((p) => p.alive);
}

function getBlackDeathLimit(player: FengshengPlayerState): number {
  if (player.characterId === 'wang_tianxiang' && player.characterRevealed) {
    return FENGSHENG_CHARACTER_BY_ID.wang_tianxiang.blackDeathLimit;
  }
  return 3;
}

function getDrawPerTurn(player: FengshengPlayerState): number {
  if (player.characterId === 'lao_gui' && player.characterRevealed) {
    return FENGSHENG_CHARACTER_BY_ID.lao_gui.drawPerTurn;
  }
  return 2;
}

function replenishDrawPileIfNeeded(state: FengshengFullState, rng: SeededRNG): void {
  if (state.drawPile.length > 0) return;
  if (state.discardPile.length === 0) return;
  state.drawPile = rng.shuffle(state.discardPile);
  state.discardPile = [];
}

function drawCards(
  state: FengshengFullState,
  player: FengshengPlayerState,
  count: number,
  rng: SeededRNG,
): FengshengCard[] {
  const drawn: FengshengCard[] = [];
  for (let i = 0; i < count; i += 1) {
    replenishDrawPileIfNeeded(state, rng);
    const card = state.drawPile.shift();
    if (!card) break;
    player.hand.push(card);
    drawn.push(card);
  }
  return drawn;
}

function findNextAlivePlayerId(state: FengshengFullState, fromPlayerId: string): string {
  const total = state.players.length;
  const fromIdx = state.players.findIndex((p) => p.id === fromPlayerId);
  if (fromIdx < 0) return getAlivePlayers(state)[0]?.id ?? fromPlayerId;
  for (let step = 1; step <= total; step += 1) {
    const candidate = state.players[(fromIdx + step) % total];
    if (candidate.alive) {
      return candidate.id;
    }
  }
  return fromPlayerId;
}

/**
 * Finds next alive recipient clockwise for doc/open delivery, skipping diverted players
 * (consuming their diverted status). Returns `{ holderId, returnedToSender }`.
 */
function advanceCircularIntel(
  state: FengshengFullState,
  fromPlayerId: string,
  senderId: string,
  passedByIds: string[],
): { holderId: string; returnedToSender: boolean } {
  const total = state.players.length;
  const fromIdx = state.players.findIndex((p) => p.id === fromPlayerId);
  if (fromIdx < 0) return { holderId: senderId, returnedToSender: true };

  for (let step = 1; step <= total; step += 1) {
    const candidate = state.players[(fromIdx + step) % total];
    if (!candidate.alive) continue;
    if (candidate.id === senderId) {
      return { holderId: senderId, returnedToSender: true };
    }
    if (passedByIds.includes(candidate.id)) {
      return { holderId: senderId, returnedToSender: true };
    }
    if (candidate.diverted) {
      candidate.diverted = false;
      passedByIds.push(candidate.id);
      continue;
    }
    return { holderId: candidate.id, returnedToSender: false };
  }
  return { holderId: senderId, returnedToSender: true };
}

function canViewerSeeInTransitCard(
  state: FengshengFullState,
  viewerId: string | null,
): boolean {
  const transit = state.inTransit;
  if (!transit) return false;
  if (transit.delivery === 'open') return true;
  if (!viewerId) return false;
  if (transit.senderId === viewerId) return true;
  if (transit.decryptedByIds.includes(viewerId)) return true;
  const viewer = getPlayer(state, viewerId);
  if (
    viewer &&
    viewer.alive &&
    viewer.characterId === 'gu_xiaomeng' &&
    viewer.characterRevealed &&
    transit.currentHolderId === viewerId
  ) {
    return true;
  }
  return false;
}

function computeAvailableActions(
  state: FengshengFullState,
  playerId: string,
): FengshengAvailableActions | null {
  if (state.phase === 'FINISHED') return null;
  const player = getPlayer(state, playerId);
  if (!player || !player.alive) return null;

  const empty: FengshengAvailableActions = {
    canRevealCharacter: false,
    playableActionCardIds: [],
    burnTargetIds: [],
    aliveTargetIds: [],
    sendableIntelCardIds: [],
    canReceiveIntel: false,
    canPassIntel: false,
    decryptCardIds: [],
    interceptCardIds: [],
    transferCardIds: [],
    transferTargetIds: [],
  };

  const aliveOthers = state.players
    .filter((p) => p.alive && p.id !== playerId)
    .map((p) => p.id);
  const burnTargets = state.players
    .filter((p) => p.alive && p.blackIntel.length > 0)
    .map((p) => p.id);

  if (state.phase === 'ACTION_PHASE') {
    if (state.currentTurnPlayerId !== playerId) return null;

    const canRevealCharacter = !player.characterRevealed;
    const canSpendActionCard = player.hand.length >= 2;
    const playableActionCardIds = canSpendActionCard
      ? player.hand
          .filter((c) => {
            if (FENGSHENG_ACTION_META[c.action].timing !== 'ACTION') return false;
            if (c.action === 'burn') return burnTargets.length > 0;
            return aliveOthers.length > 0;
          })
          .map((c) => c.id)
      : [];

    const sendableIntelCardIds = player.hand.map((c) => c.id);

    return {
      ...empty,
      canRevealCharacter,
      playableActionCardIds,
      burnTargetIds: burnTargets,
      aliveTargetIds: aliveOthers,
      sendableIntelCardIds,
    };
  }

  if (state.phase === 'INTEL_PASSING' && state.inTransit) {
    const transit = state.inTransit;
    const isHolder = transit.currentHolderId === playerId;
    const alreadySees = canViewerSeeInTransitCard(state, playerId);

    const decryptCardIds =
      transit.delivery !== 'open' && !alreadySees
        ? player.hand.filter((c) => c.action === 'decrypt').map((c) => c.id)
        : [];
    const interceptCardIds = !isHolder
      ? player.hand.filter((c) => c.action === 'intercept').map((c) => c.id)
      : [];
    const transferCardIds =
      isHolder && aliveOthers.length > 0
        ? player.hand.filter((c) => c.action === 'transfer').map((c) => c.id)
        : [];

    if (!isHolder && decryptCardIds.length === 0 && interceptCardIds.length === 0) {
      return null;
    }

    return {
      ...empty,
      canRevealCharacter: isHolder && !player.characterRevealed,
      canReceiveIntel: isHolder,
      canPassIntel: isHolder && !player.locked && !transit.returnedToSender,
      decryptCardIds,
      interceptCardIds,
      transferCardIds,
      transferTargetIds: isHolder ? aliveOthers : [],
    };
  }

  return null;
}

function buildPendingInteraction(state: FengshengFullState): PendingInteraction {
  if (state.phase === 'FINISHED') {
    return {
      phase: state.phase,
      kind: 'TURN_ACTION',
      expectedActors: [],
      context: { prompt: '暗战尘埃落定，情报战局已决出胜负' },
    };
  }

  if (state.phase === 'ACTION_PHASE') {
    const active = getPlayer(state, state.currentTurnPlayerId);
    return {
      phase: state.phase,
      kind: 'TURN_ACTION',
      expectedActors: [state.currentTurnPlayerId],
      context: {
        prompt: `轮到 ${active?.name ?? '当前特工'}：可先使用功能牌，然后选择 1 张密电发出`,
      },
    };
  }

  const transit = state.inTransit;
  if (!transit) {
    return {
      phase: state.phase,
      kind: 'TURN_ACTION',
      expectedActors: [state.currentTurnPlayerId],
      context: { prompt: '等待情报传递结算' },
    };
  }

  const holder = getPlayer(state, transit.currentHolderId);
  const expectedActors: string[] = [transit.currentHolderId];
  for (const p of state.players) {
    if (!p.alive || p.id === transit.currentHolderId) continue;
    const actions = computeAvailableActions(state, p.id);
    if (actions && (actions.decryptCardIds.length > 0 || actions.interceptCardIds.length > 0)) {
      expectedActors.push(p.id);
    }
  }

  const deliveryLabel =
    transit.delivery === 'open'
      ? '明文公开密电'
      : transit.delivery === 'telegraph'
        ? '直达加急密电'
        : '暗文文本密电';

  return {
    phase: state.phase,
    kind: 'DIRECT_RESPONSE',
    expectedActors,
    context: {
      holderId: transit.currentHolderId,
      senderId: transit.senderId,
      delivery: transit.delivery,
      returnedToSender: transit.returnedToSender,
      prompt: transit.returnedToSender
        ? `${deliveryLabel}退回发报人 ${holder?.name ?? ''} 面前，必须接收或「转移」`
        : holder?.locked
          ? `${holder.name} 已被「锁定」，必须接收或使用「转移」改道`
          : `${deliveryLabel}传至 ${holder?.name ?? ''} 面前：决定接收或放行`,
    },
  };
}

function evaluateVictory(
  state: FengshengFullState,
  lastReceiver: FengshengPlayerState,
): { winnerIds: string[]; winningFaction: FengshengFaction } | null {
  // 1. Direct Intel Victory by receiver (if still alive after receiving)
  if (lastReceiver.alive) {
    if (lastReceiver.faction === 'red' && lastReceiver.redIntel.length >= 3) {
      return {
        winnerIds: state.players.filter((p) => p.faction === 'red').map((p) => p.id),
        winningFaction: 'red',
      };
    }
    if (lastReceiver.faction === 'blue' && lastReceiver.blueIntel.length >= 3) {
      return {
        winnerIds: state.players.filter((p) => p.faction === 'blue').map((p) => p.id),
        winningFaction: 'blue',
      };
    }
    if (
      lastReceiver.faction === 'green' &&
      lastReceiver.redIntel.length + lastReceiver.blueIntel.length >= 4
    ) {
      return {
        winnerIds: [lastReceiver.id],
        winningFaction: 'green',
      };
    }
  }

  // 2. Green Lone Wolf survival mission: 2+ players eliminated while green stays alive
  if (state.eliminatedCount >= 2) {
    const aliveGreens = state.players.filter((p) => p.alive && p.faction === 'green');
    if (aliveGreens.length > 0) {
      return {
        winnerIds: aliveGreens.map((p) => p.id),
        winningFaction: 'green',
      };
    }
  }

  // 3. Faction wipeout check
  const alive = getAlivePlayers(state);
  if (alive.length === 1) {
    return {
      winnerIds: [alive[0].id],
      winningFaction: alive[0].faction,
    };
  }
  const aliveRed = alive.filter((p) => p.faction === 'red');
  const aliveBlue = alive.filter((p) => p.faction === 'blue');
  if (aliveRed.length === 0 && aliveBlue.length > 0) {
    return {
      winnerIds: state.players.filter((p) => p.faction === 'blue').map((p) => p.id),
      winningFaction: 'blue',
    };
  }
  if (aliveBlue.length === 0 && aliveRed.length > 0) {
    return {
      winnerIds: state.players.filter((p) => p.faction === 'red').map((p) => p.id),
      winningFaction: 'red',
    };
  }
  return null;
}

function resolveIntelReceipt(
  state: FengshengFullState,
  receiver: FengshengPlayerState,
  card: FengshengCard,
  senderId: string,
  rng: SeededRNG,
  events: FengshengDomainEvent[],
  verb: '接收' | '截获',
): void {
  receiver.locked = false;
  if (card.color === 'red') {
    receiver.redIntel.push(card);
  } else if (card.color === 'blue') {
    receiver.blueIntel.push(card);
  } else {
    receiver.blackIntel.push(card);
  }
  state.inTransit = null;

  const colorLabel =
    card.color === 'red' ? '红情报' : card.color === 'blue' ? '蓝情报' : '黑情报';
  let note = `${receiver.name} ${verb}了 1 张【${colorLabel}】`;

  // Character draw triggers
  if (receiver.characterRevealed) {
    if (receiver.characterId === 'bai_xiaonian' && card.color !== 'black') {
      drawCards(state, receiver, 1, rng);
      note += '（机要秘书触发「左右逢源」摸 1 张）';
    } else if (receiver.characterId === 'liu_ye') {
      drawCards(state, receiver, 1, rng);
      note += '（黑市掮客触发「八面玲珑」摸 1 张）';
    }
  }

  // Elimination check
  const deathLimit = getBlackDeathLimit(receiver);
  if (receiver.blackIntel.length >= deathLimit) {
    receiver.alive = false;
    receiver.characterRevealed = true;
    receiver.locked = false;
    receiver.diverted = false;
    state.discardPile.push(...receiver.hand);
    receiver.hand = [];
    state.eliminatedCount += 1;
    events.push({
      type: 'PLAYER_ELIMINATED',
      playerId: receiver.id,
      faction: receiver.faction,
    });
    note += `！集满 ${deathLimit} 张黑情报当场阵亡（身份亮明：${FENGSHENG_FACTION_META[receiver.faction].name}）`;

    if (state.enabledDlcs.includes('urgent_telegraph')) {
      const sender = getPlayer(state, senderId);
      if (sender && sender.alive && sender.id !== receiver.id) {
        drawCards(state, sender, 2, rng);
        note += `；发报人 ${sender.name} 触发【加急电报】摸 2 张牌！`;
      }
    }
  }

  // Victory check
  const victory = evaluateVictory(state, receiver);
  if (victory) {
    state.phase = 'FINISHED';
    state.winnerIds = victory.winnerIds;
    state.winningFaction = victory.winningFaction;
    state.lastActionNote = `${note} —— ${FENGSHENG_FACTION_META[victory.winningFaction].name}获得最终胜利！`;
    events.push({
      type: 'GAME_FINISHED',
      winnerIds: victory.winnerIds,
      winningFaction: victory.winningFaction,
    });
    return;
  }

  // Advance to next alive player's turn
  const nextTurnId = findNextAlivePlayerId(state, state.currentTurnPlayerId);
  const nextPlayer = getPlayer(state, nextTurnId)!;
  state.currentTurnPlayerId = nextTurnId;
  state.turnCount += 1;
  state.phase = 'ACTION_PHASE';
  const drawnCount = drawCards(state, nextPlayer, getDrawPerTurn(nextPlayer), rng).length;
  state.lastActionNote = `${note}。轮到 ${nextPlayer.name} 行动（摸 ${drawnCount} 张牌）`;
}

function projectView(
  state: FengshengFullState,
  viewerId: string | null,
): FengshengPlayerView {
  const isFinished = state.phase === 'FINISHED';
  const myProbes = viewerId ? (state.probedFactions[viewerId] ?? {}) : {};

  let inTransitView: FengshengInTransitIntel | null = null;
  if (state.inTransit) {
    const canSee = isFinished || canViewerSeeInTransitCard(state, viewerId);
    inTransitView = {
      senderId: state.inTransit.senderId,
      currentHolderId: state.inTransit.currentHolderId,
      delivery: state.inTransit.delivery,
      revealedCard: canSee ? state.inTransit.card : null,
      passedByIds: [...state.inTransit.passedByIds],
      returnedToSender: state.inTransit.returnedToSender,
    };
  }

  return {
    gameId: 'fengsheng',
    seq: state.seq,
    enabledDlcs: [...state.enabledDlcs],
    phase: state.phase,
    turnCount: state.turnCount,
    currentTurnPlayerId: state.currentTurnPlayerId,
    deckCount: state.drawPile.length,
    discardCount: state.discardPile.length,
    eliminatedCount: state.eliminatedCount,
    lastActionNote: state.lastActionNote,
    inTransit: inTransitView,
    probedFactions: { ...myProbes },
    players: state.players.map((p) => {
      const isSelf = viewerId !== null && p.id === viewerId;
      const showCharacter = isFinished || isSelf || p.characterRevealed || !p.alive;
      const showFaction =
        isFinished || isSelf || !p.alive || Boolean(myProbes[p.id]);
      const showHand = isFinished || isSelf;
      return {
        playerId: p.id,
        name: p.name,
        seatIndex: p.seatIndex,
        alive: p.alive,
        characterId: showCharacter ? p.characterId : null,
        characterRevealed: p.characterRevealed,
        faction: showFaction ? p.faction : null,
        handCount: p.hand.length,
        hand: showHand ? [...p.hand] : null,
        redIntel: [...p.redIntel],
        blueIntel: [...p.blueIntel],
        blackIntel: [...p.blackIntel],
        locked: p.locked,
        diverted: p.diverted,
      };
    }),
    winnerIds: [...state.winnerIds],
    winningFaction: state.winningFaction,
    pendingInteraction: state.pendingInteraction,
    availableActions: viewerId ? computeAvailableActions(state, viewerId) : null,
  };
}

export const fengshengModule: IGameModule<
  FengshengFullState,
  FengshengCommand,
  FengshengPlayerView,
  FengshengDomainEvent
> = {
  metadata: {
    gameId: 'fengsheng',
    name: '风声',
    minPlayers: 4,
    maxPlayers: 8,
    estimatedMinutes: 30,
    description:
      '经典 4-8 人谍战情报心理战：红蓝阵营与绿方独狼暗战交锋，发暗电、试探阵营、锁定截获与转移反杀！',
    availableDlcs: [...FENGSHENG_DLCS],
  },
  commandSchema: FengshengCommandSchema,

  setupGame(
    players: GamePlayerSetup[],
    options: Record<string, unknown>,
    rng: SeededRNG,
  ): FengshengFullState {
    if (players.length < 4 || players.length > 8) {
      throw new Error('《风声》需要 4 至 8 名特工参与');
    }

    const rawDlcs = Array.isArray(options?.enabledDlcs)
      ? (options.enabledDlcs as string[])
      : ['urgent_telegraph'];
    const validDlcSet = new Set<string>(FENGSHENG_DLCS.map((d) => d.dlcId));
    const enabledDlcs = rawDlcs.filter((id): id is FengshengDlcId => validDlcSet.has(id));

    const urgentTelegraph = enabledDlcs.includes('urgent_telegraph');
    const secretCharacter = enabledDlcs.includes('secret_character');
    const doubleAgent = enabledDlcs.includes('double_agent');

    const factions = rng.shuffle(
      getFengshengFactionsForPlayerCount(players.length, doubleAgent),
    );
    const charPool = rng.shuffle(FENGSHENG_CHARACTERS.map((c) => c.id));
    const deck = rng.shuffle(createFengshengDeck(urgentTelegraph));

    const playerStates: FengshengPlayerState[] = players.map((p, idx) => ({
      id: p.id,
      name: p.name,
      seatIndex: p.seatIndex,
      alive: true,
      faction: factions[idx],
      characterId: charPool[idx],
      characterRevealed: !secretCharacter,
      hand: [],
      redIntel: [],
      blueIntel: [],
      blackIntel: [],
      locked: false,
      diverted: false,
    }));

    const state: FengshengFullState = {
      gameId: 'fengsheng',
      seq: 0,
      rngSeed: rng.getSeed(),
      rngCursor: rng.getCursor(),
      enabledDlcs,
      phase: 'ACTION_PHASE',
      turnCount: 1,
      currentTurnPlayerId: playerStates[0].id,
      drawPile: deck,
      discardPile: [],
      eliminatedCount: 0,
      lastActionNote: `暗战开启！全员已秘密领受阵营密令，轮到 ${playerStates[0].name} 率先发报。`,
      inTransit: null,
      probedFactions: Object.fromEntries(playerStates.map((p) => [p.id, {}])),
      players: playerStates,
      winnerIds: [],
      winningFaction: null,
      pendingInteraction: {
        phase: 'ACTION_PHASE',
        kind: 'TURN_ACTION',
        expectedActors: [playerStates[0].id],
        context: {},
      },
    };

    // Deal 4 starting cards to every player
    for (const p of state.players) {
      drawCards(state, p, 4, rng);
    }

    // Starting turn draw for seat 0
    const first = state.players[0];
    drawCards(state, first, getDrawPerTurn(first), rng);

    state.rngCursor = rng.getCursor();
    state.pendingInteraction = buildPendingInteraction(state);
    return state;
  },

  validateCommand(
    state: FengshengFullState,
    actorId: string,
    command: FengshengCommand,
  ): ValidationResult {
    if (state.phase === 'FINISHED') {
      return {
        valid: false,
        errorCode: ErrorCode.RULE_VIOLATION,
        errorMessage: '本局《风声》已结束',
      };
    }

    const actions = computeAvailableActions(state, actorId);
    if (!actions) {
      return {
        valid: false,
        errorCode: ErrorCode.NOT_YOUR_TURN,
        errorMessage: '当前不是你的响应时机',
      };
    }

    const actor = getPlayer(state, actorId);
    if (!actor || !actor.alive) {
      return {
        valid: false,
        errorCode: ErrorCode.RULE_VIOLATION,
        errorMessage: '阵亡特工无法继续行动',
      };
    }

    switch (command.type) {
      case 'REVEAL_CHARACTER': {
        if (!actions.canRevealCharacter) {
          return {
            valid: false,
            errorCode: ErrorCode.RULE_VIOLATION,
            errorMessage: '你的特工角色已经亮明或当前不可亮明',
          };
        }
        return { valid: true };
      }

      case 'PLAY_ACTION_CARD': {
        if (state.phase !== 'ACTION_PHASE') {
          return {
            valid: false,
            errorCode: ErrorCode.RULE_VIOLATION,
            errorMessage: '只能在自己的行动阶段打出此类功能牌',
          };
        }
        if (!actions.playableActionCardIds.includes(command.cardId)) {
          return {
            valid: false,
            errorCode: ErrorCode.RULE_VIOLATION,
            errorMessage: '该手牌不可作为行动功能牌打出（或需至少保留 1 张密电发送）',
          };
        }
        const card = actor.hand.find((c) => c.id === command.cardId);
        if (!card) {
          return {
            valid: false,
            errorCode: ErrorCode.RULE_VIOLATION,
            errorMessage: '手牌中不存在该卡牌',
          };
        }
        if (card.action === 'burn') {
          if (!actions.burnTargetIds.includes(command.targetPlayerId)) {
            return {
              valid: false,
              errorCode: ErrorCode.RULE_VIOLATION,
              errorMessage: '目标玩家面前没有可烧毁的黑情报',
            };
          }
        } else if (!actions.aliveTargetIds.includes(command.targetPlayerId)) {
          return {
            valid: false,
            errorCode: ErrorCode.RULE_VIOLATION,
            errorMessage: '必须指定一名其他存活玩家作为目标',
          };
        }
        return { valid: true };
      }

      case 'SEND_INTEL': {
        if (state.phase !== 'ACTION_PHASE') {
          return {
            valid: false,
            errorCode: ErrorCode.RULE_VIOLATION,
            errorMessage: '当前不在发报阶段',
          };
        }
        const card = actor.hand.find((c) => c.id === command.cardId);
        if (!card) {
          return {
            valid: false,
            errorCode: ErrorCode.RULE_VIOLATION,
            errorMessage: '未找到要发出的密电牌',
          };
        }
        if (card.delivery === 'telegraph') {
          if (
            !command.targetPlayerId ||
            !actions.aliveTargetIds.includes(command.targetPlayerId)
          ) {
            return {
              valid: false,
              errorCode: ErrorCode.RULE_VIOLATION,
              errorMessage: '「直达」密电必须指定一名其他存活收报人',
            };
          }
        }
        return { valid: true };
      }

      case 'RECEIVE_INTEL': {
        if (state.phase !== 'INTEL_PASSING' || !actions.canReceiveIntel) {
          return {
            valid: false,
            errorCode: ErrorCode.RULE_VIOLATION,
            errorMessage: '当前没有到达你面前的密电可供接收',
          };
        }
        return { valid: true };
      }

      case 'PASS_INTEL': {
        if (state.phase !== 'INTEL_PASSING' || !actions.canPassIntel) {
          return {
            valid: false,
            errorCode: ErrorCode.RULE_VIOLATION,
            errorMessage: '你已被锁定或密电已退回发报人，无法放行',
          };
        }
        return { valid: true };
      }

      case 'DECRYPT_INTEL': {
        if (state.phase !== 'INTEL_PASSING' || !actions.decryptCardIds.includes(command.cardId)) {
          return {
            valid: false,
            errorCode: ErrorCode.RULE_VIOLATION,
            errorMessage: '当前不可使用该破译牌（明文或已知密电无需破译）',
          };
        }
        return { valid: true };
      }

      case 'INTERCEPT_INTEL': {
        if (
          state.phase !== 'INTEL_PASSING' ||
          !actions.interceptCardIds.includes(command.cardId)
        ) {
          return {
            valid: false,
            errorCode: ErrorCode.RULE_VIOLATION,
            errorMessage: '当前不可发动截获（或密电已在你面前）',
          };
        }
        return { valid: true };
      }

      case 'TRANSFER_INTEL': {
        if (
          state.phase !== 'INTEL_PASSING' ||
          !actions.transferCardIds.includes(command.cardId) ||
          !actions.transferTargetIds.includes(command.targetPlayerId)
        ) {
          return {
            valid: false,
            errorCode: ErrorCode.RULE_VIOLATION,
            errorMessage: '转移牌仅在密电到达你面前时可用，且需指定其他存活玩家',
          };
        }
        return { valid: true };
      }
    }
  },

  applyCommand(
    state: FengshengFullState,
    actorId: string,
    command: FengshengCommand,
    rng: SeededRNG,
  ): ApplyResult<FengshengFullState, FengshengDomainEvent> {
    const next = cloneState(state);
    const events: FengshengDomainEvent[] = [];
    const actor = getPlayer(next, actorId)!;

    switch (command.type) {
      case 'REVEAL_CHARACTER': {
        actor.characterRevealed = true;
        const charDef = FENGSHENG_CHARACTER_BY_ID[actor.characterId];
        let bonusNote = '';
        if (actor.characterId === 'lao_gui' && next.phase === 'ACTION_PHASE') {
          drawCards(next, actor, 1, rng);
          bonusNote = '并立即发动「深谋远虑」补摸 1 张牌';
        }
        next.lastActionNote = `${actor.name} 亮明特工身份【${charDef.name}·${charDef.skillName}】${bonusNote}！`;
        events.push({
          type: 'CHARACTER_REVEALED',
          playerId: actor.id,
          characterId: actor.characterId,
        });
        break;
      }

      case 'PLAY_ACTION_CARD': {
        const idx = actor.hand.findIndex((c) => c.id === command.cardId);
        const [card] = actor.hand.splice(idx, 1);
        next.discardPile.push(card);
        const target = getPlayer(next, command.targetPlayerId)!;

        if (card.action === 'probe') {
          if (!next.probedFactions[actor.id]) {
            next.probedFactions[actor.id] = {};
          }
          next.probedFactions[actor.id][target.id] = target.faction;
          let extra = '';
          if (actor.characterId === 'jin_shenghuo' && actor.characterRevealed) {
            drawCards(next, actor, 1, rng);
            extra = '（审讯官「洞察秋毫」摸 1 张）';
          }
          next.lastActionNote = `${actor.name} 对 ${target.name} 发动了「试探」，秘密查明了其真实阵营！${extra}`;
        } else if (card.action === 'lock') {
          target.locked = true;
          let extra = '';
          if (actor.characterId === 'wu_da' && actor.characterRevealed) {
            drawCards(next, actor, 1, rng);
            extra = '（行动队长「步步紧逼」摸 1 张）';
          }
          next.lastActionNote = `${actor.name} 锁定了 ${target.name}（下一份密电必须接收）！${extra}`;
        } else if (card.action === 'divert') {
          target.diverted = true;
          next.lastActionNote = `${actor.name} 对 ${target.name} 使出「调虎离山」（下一份密电将跳过他）！`;
        } else if (card.action === 'burn') {
          const burned = target.blackIntel.pop();
          if (burned) {
            next.discardPile.push(burned);
          }
          next.lastActionNote = `${actor.name} 使用「烧毁」帮 ${target.name} 销毁了 1 张致命黑情报！`;
        }

        events.push({
          type: 'ACTION_PLAYED',
          playerId: actor.id,
          action: card.action,
          targetPlayerId: target.id,
        });
        break;
      }

      case 'SEND_INTEL': {
        const idx = actor.hand.findIndex((c) => c.id === command.cardId);
        const [card] = actor.hand.splice(idx, 1);
        const passedByIds: string[] = [];
        let holderId: string;
        let returnedToSender = false;

        if (card.delivery === 'telegraph') {
          const target = getPlayer(next, command.targetPlayerId!)!;
          if (target.diverted) {
            target.diverted = false;
            passedByIds.push(target.id);
            holderId = actor.id;
            returnedToSender = true;
          } else {
            holderId = target.id;
            returnedToSender = false;
          }
        } else {
          const route = advanceCircularIntel(next, actor.id, actor.id, passedByIds);
          holderId = route.holderId;
          returnedToSender = route.returnedToSender;
        }

        next.phase = 'INTEL_PASSING';
        next.inTransit = {
          senderId: actor.id,
          currentHolderId: holderId,
          card,
          delivery: card.delivery,
          decryptedByIds: [],
          passedByIds,
          returnedToSender,
        };

        const holder = getPlayer(next, holderId)!;
        const deliveryLabel =
          card.delivery === 'open'
            ? `明文【${card.color === 'red' ? '红' : card.color === 'blue' ? '蓝' : '黑'}情报】`
            : card.delivery === 'telegraph'
              ? '直达暗文密电'
              : '顺时针暗文密电';

        next.lastActionNote = returnedToSender
          ? `${actor.name} 发出${deliveryLabel}，因目标被调离而直接弹回自己面前！`
          : `${actor.name} 发出了一封${deliveryLabel}，现已传至 ${holder.name} 面前。`;

        events.push({
          type: 'INTEL_SENT',
          senderId: actor.id,
          delivery: card.delivery,
          holderId,
        });
        break;
      }

      case 'RECEIVE_INTEL': {
        const transit = next.inTransit!;
        events.push({
          type: 'INTEL_RECEIVED',
          playerId: actor.id,
          card: transit.card,
        });
        resolveIntelReceipt(next, actor, transit.card, transit.senderId, rng, events, '接收');
        break;
      }

      case 'PASS_INTEL': {
        const transit = next.inTransit!;
        transit.passedByIds.push(actor.id);

        if (transit.delivery === 'telegraph') {
          transit.currentHolderId = transit.senderId;
          transit.returnedToSender = true;
        } else {
          const route = advanceCircularIntel(
            next,
            actor.id,
            transit.senderId,
            transit.passedByIds,
          );
          transit.currentHolderId = route.holderId;
          transit.returnedToSender = route.returnedToSender;
        }

        const nextHolder = getPlayer(next, transit.currentHolderId)!;
        next.lastActionNote = transit.returnedToSender
          ? `${actor.name} 放行密电，情报无人认领退回发报人 ${nextHolder.name} 面前！`
          : `${actor.name} 放行了密电，现传至 ${nextHolder.name} 面前。`;

        events.push({
          type: 'INTEL_PASSED',
          playerId: actor.id,
          nextHolderId: nextHolder.id,
        });
        break;
      }

      case 'DECRYPT_INTEL': {
        const idx = actor.hand.findIndex((c) => c.id === command.cardId);
        const [card] = actor.hand.splice(idx, 1);
        next.discardPile.push(card);
        next.inTransit!.decryptedByIds.push(actor.id);

        let extra = '';
        if (actor.characterId === 'li_ningyu' && actor.characterRevealed) {
          drawCards(next, actor, 1, rng);
          extra = '（破译专家「见微知著」摸 1 张）';
        }
        next.lastActionNote = `${actor.name} 打出「破译」，秘密窥见了当前密电的真实颜色！${extra}`;
        events.push({ type: 'INTEL_DECRYPTED', playerId: actor.id });
        break;
      }

      case 'INTERCEPT_INTEL': {
        const idx = actor.hand.findIndex((c) => c.id === command.cardId);
        const [card] = actor.hand.splice(idx, 1);
        next.discardPile.push(card);
        const transit = next.inTransit!;
        events.push({
          type: 'INTEL_INTERCEPTED',
          playerId: actor.id,
          card: transit.card,
        });
        resolveIntelReceipt(next, actor, transit.card, transit.senderId, rng, events, '截获');
        break;
      }

      case 'TRANSFER_INTEL': {
        const idx = actor.hand.findIndex((c) => c.id === command.cardId);
        const [card] = actor.hand.splice(idx, 1);
        next.discardPile.push(card);
        actor.locked = false;

        const target = getPlayer(next, command.targetPlayerId)!;
        const transit = next.inTransit!;
        transit.currentHolderId = target.id;
        transit.returnedToSender = target.id === transit.senderId;

        next.lastActionNote = `${actor.name} 打出「转移」，将密电瞬间改道甩给 ${target.name}！`;
        events.push({
          type: 'INTEL_TRANSFERRED',
          playerId: actor.id,
          targetPlayerId: target.id,
        });
        break;
      }
    }

    next.seq += 1;
    next.rngCursor = rng.getCursor();
    next.pendingInteraction = buildPendingInteraction(next);

    return { nextState: next, events };
  },

  projectViewForPlayer(state: FengshengFullState, playerId: string): FengshengPlayerView {
    return projectView(state, playerId);
  },

  projectViewForSpectator(state: FengshengFullState): FengshengPlayerView {
    return projectView(state, null);
  },

  extractMatchResult(state: FengshengFullState): MatchSummary | null {
    if (state.phase !== 'FINISHED') return null;

    const winnerSet = new Set(state.winnerIds);
    const ranked = [...state.players].sort((a, b) => {
      const aWin = winnerSet.has(a.id) ? 0 : 1;
      const bWin = winnerSet.has(b.id) ? 0 : 1;
      if (aWin !== bWin) return aWin - bWin;
      if (a.alive !== b.alive) return a.alive ? -1 : 1;
      const aScore = a.redIntel.length + a.blueIntel.length - a.blackIntel.length;
      const bScore = b.redIntel.length + b.blueIntel.length - b.blackIntel.length;
      return bScore - aScore;
    });

    const rankings: PlayerRankEntry[] = ranked.map((p, idx) => ({
      playerId: p.id,
      nickname: p.name,
      score: p.redIntel.length + p.blueIntel.length,
      rank: winnerSet.has(p.id) ? 1 : idx + 1,
      breakdown: {
        阵营: FENGSHENG_FACTION_META[p.faction].name,
        特工: FENGSHENG_CHARACTER_BY_ID[p.characterId].name,
        红情报: p.redIntel.length,
        蓝情报: p.blueIntel.length,
        黑情报: p.blackIntel.length,
        状态: p.alive ? '存活' : '阵亡',
      },
    }));

    return {
      gameId: 'fengsheng',
      winnerIds: [...state.winnerIds],
      rankings,
      totalTurnsOrDays: state.turnCount,
      finishedAt: '',
    };
  },
};
