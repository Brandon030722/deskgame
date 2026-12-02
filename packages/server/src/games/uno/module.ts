import {
  createStandardUnoDeck,
  ErrorCode,
  UNO_COLORS,
  UNO_DLCS,
  UnoCommandSchema,
  type MatchSummary,
  type PendingInteraction,
  type PlayerRankEntry,
  type UnoAvailableActions,
  type UnoCard,
  type UnoColor,
  type UnoCommand,
  type UnoDirection,
  type UnoDlcId,
  type UnoDomainEvent,
  type UnoPlayerView,
} from '@deskgame/shared';
import type {
  ApplyResult,
  GamePlayerSetup,
  IGameModule,
  SeededRNG,
  ValidationResult,
} from '../../engine/types.js';
import type { UnoFullState, UnoPlayerState } from './state.js';

const NO_MERCY_HAND_LIMIT = 25;
const NO_MERCY_MAX_CHAIN_DRAW = 5;

function cloneState(state: UnoFullState): UnoFullState {
  return structuredClone(state);
}

function getActivePlayers(state: UnoFullState): UnoPlayerState[] {
  return state.players.filter((p) => !p.eliminated);
}

function getPlayer(state: UnoFullState, playerId: string): UnoPlayerState | undefined {
  return state.players.find((p) => p.id === playerId);
}

function getNextActivePlayerId(
  state: UnoFullState,
  fromPlayerId: string,
  steps = 1,
): string {
  const active = getActivePlayers(state);
  if (active.length === 0) return fromPlayerId;
  const total = state.players.length;
  const fromIdx = state.players.findIndex((p) => p.id === fromPlayerId);
  if (fromIdx < 0) return active[0].id;

  let cursor = fromIdx;
  let remaining = steps;
  let safety = 0;
  while (remaining > 0 && safety < total * (steps + 2)) {
    cursor = (cursor + state.direction + total) % total;
    if (!state.players[cursor].eliminated) {
      remaining -= 1;
    }
    safety += 1;
  }
  return state.players[cursor].id;
}

export function canPlayCardOn(
  card: UnoCard,
  topDiscard: UnoCard,
  activeColor: UnoColor,
): boolean {
  if (card.color === 'wild') return true;
  if (card.color === activeColor) return true;
  if (card.kind === 'number' && topDiscard.kind === 'number') {
    return card.value === topDiscard.value;
  }
  return card.kind !== 'number' && card.kind === topDiscard.kind;
}

export function canStackPenaltyCard(
  card: UnoCard,
  pendingKind: 'draw_two' | 'wild_draw_four' | null,
): boolean {
  if (!pendingKind) return false;
  if (pendingKind === 'draw_two') {
    return card.kind === 'draw_two' || card.kind === 'wild_draw_four';
  }
  return card.kind === 'wild_draw_four';
}

export function isExactJumpInMatch(card: UnoCard, topDiscard: UnoCard): boolean {
  if (card.color === 'wild' || topDiscard.color === 'wild') return false;
  if (card.color !== topDiscard.color) return false;
  if (card.kind !== topDiscard.kind) return false;
  if (card.kind === 'number') return card.value === topDiscard.value;
  return true;
}

function replenishDrawPileIfNeeded(state: UnoFullState, rng: SeededRNG): void {
  if (state.drawPile.length > 0) return;
  if (state.discardPile.length <= 1) return;
  const top = state.discardPile.pop()!;
  const recycled = rng.shuffle(state.discardPile);
  state.discardPile = [top];
  state.drawPile = recycled;
}

function drawCardsForPlayer(
  state: UnoFullState,
  player: UnoPlayerState,
  count: number,
  rng: SeededRNG,
): UnoCard[] {
  const drawn: UnoCard[] = [];
  for (let i = 0; i < count; i += 1) {
    replenishDrawPileIfNeeded(state, rng);
    const card = state.drawPile.shift();
    if (!card) break;
    player.hand.push(card);
    drawn.push(card);
  }
  if (player.hand.length > 1) {
    player.saidUno = false;
    player.unoVulnerable = false;
  }
  return drawn;
}

function checkNoMercyElimination(
  state: UnoFullState,
  player: UnoPlayerState,
  events: UnoDomainEvent[],
): boolean {
  if (!state.enabledDlcs.includes('no_mercy')) return false;
  if (player.eliminated || player.hand.length < NO_MERCY_HAND_LIMIT) return false;

  player.eliminated = true;
  player.unoVulnerable = false;
  events.push({ type: 'PLAYER_ELIMINATED', playerId: player.id });
  state.lastActionNote = `${player.name} 手牌满 ${NO_MERCY_HAND_LIMIT} 张爆牌出局！`;

  const remaining = getActivePlayers(state);
  if (remaining.length <= 1) {
    state.phase = 'FINISHED';
    state.winnerIds = remaining.map((p) => p.id);
    events.push({ type: 'GAME_FINISHED', winnerIds: state.winnerIds });
    return true;
  }
  return false;
}

function buildPendingInteraction(state: UnoFullState): PendingInteraction {
  if (state.phase === 'FINISHED') {
    return { phase: 'FINISHED', expectedActors: [], kind: 'TURN_ACTION', context: {} };
  }

  const actors = new Set<string>([state.currentTurnPlayerId]);
  const topDiscard = state.discardPile[state.discardPile.length - 1];

  // Anyone vulnerable can declare UNO; any other active player can catch UNO
  const vulnerable = state.players.find((p) => !p.eliminated && p.unoVulnerable);
  if (vulnerable) {
    for (const p of getActivePlayers(state)) {
      actors.add(p.id);
    }
  }

  // Jump-In DLC allows any active player with exact match card during PLAY_TURN
  if (state.phase === 'PLAY_TURN' && state.enabledDlcs.includes('jump_in') && topDiscard) {
    for (const p of getActivePlayers(state)) {
      if (p.id !== state.currentTurnPlayerId && p.hand.some((c) => isExactJumpInMatch(c, topDiscard))) {
        actors.add(p.id);
      }
    }
  }

  return {
    phase: state.phase,
    expectedActors: Array.from(actors),
    kind: state.phase === 'PLAY_TURN' ? 'TURN_ACTION' : 'DIRECT_RESPONSE',
    context: {
      currentTurnPlayerId: state.currentTurnPlayerId,
      activeColor: state.activeColor,
      pendingDrawCount: state.pendingDrawCount,
    },
  };
}

function computeAvailableActions(
  state: UnoFullState,
  playerId: string,
): UnoAvailableActions | null {
  if (state.phase === 'FINISHED') return null;
  const me = getPlayer(state, playerId);
  if (!me || me.eliminated) return null;

  const topDiscard = state.discardPile[state.discardPile.length - 1];
  const isTurn = state.currentTurnPlayerId === playerId;
  const canCallUno = me.unoVulnerable || (isTurn && me.hand.length === 2 && !me.saidUno);
  const catchableUnoTargetIds = state.players
    .filter((p) => !p.eliminated && p.id !== playerId && p.unoVulnerable)
    .map((p) => p.id);

  let playableCardIds: string[] = [];
  let canDraw = false;
  let canPlayDrawnCard = false;
  let drawnCardNeedsColor = false;
  let canPassAfterDraw = false;
  let canAcceptPenalty = false;
  let canChallengeWild4 = false;
  let stackableCardIds: string[] = [];
  let swapTargetIds: string[] = [];
  let jumpInCardIds: string[] = [];

  if (state.phase === 'PLAY_TURN') {
    if (isTurn) {
      playableCardIds = me.hand
        .filter((c) => canPlayCardOn(c, topDiscard, state.activeColor))
        .map((c) => c.id);
      canDraw = state.drawPile.length > 0 || state.discardPile.length > 1;
    } else if (state.enabledDlcs.includes('jump_in')) {
      jumpInCardIds = me.hand
        .filter((c) => isExactJumpInMatch(c, topDiscard))
        .map((c) => c.id);
    }
  } else if (state.phase === 'DRAWN_PLAY_OR_PASS' && isTurn && state.drawnCardId) {
    const drawn = me.hand.find((c) => c.id === state.drawnCardId);
    if (drawn && canPlayCardOn(drawn, topDiscard, state.activeColor)) {
      canPlayDrawnCard = true;
      drawnCardNeedsColor = drawn.color === 'wild';
    }
    canPassAfterDraw = true;
  } else if (state.phase === 'PENALTY_RESPONSE' && isTurn) {
    canAcceptPenalty = true;
    if (state.wild4Challenge && state.pendingDrawCount === 4) {
      canChallengeWild4 = true;
    }
    if (state.enabledDlcs.includes('stacking')) {
      stackableCardIds = me.hand
        .filter((c) => canStackPenaltyCard(c, state.pendingDrawKind))
        .map((c) => c.id);
    }
  } else if (state.phase === 'CHOOSE_SWAP_TARGET' && isTurn) {
    swapTargetIds = getActivePlayers(state)
      .filter((p) => p.id !== playerId)
      .map((p) => p.id);
  }

  const hasAnyAction =
    playableCardIds.length > 0 ||
    canDraw ||
    canPlayDrawnCard ||
    canPassAfterDraw ||
    canAcceptPenalty ||
    canChallengeWild4 ||
    stackableCardIds.length > 0 ||
    swapTargetIds.length > 0 ||
    canCallUno ||
    catchableUnoTargetIds.length > 0 ||
    jumpInCardIds.length > 0;

  if (!hasAnyAction) return null;

  return {
    playableCardIds,
    canDraw,
    canPlayDrawnCard,
    drawnCardNeedsColor,
    canPassAfterDraw,
    canAcceptPenalty,
    canChallengeWild4,
    stackableCardIds,
    swapTargetIds,
    canCallUno,
    catchableUnoTargetIds,
    jumpInCardIds,
  };
}

function finalizeCardPlay(
  next: UnoFullState,
  actor: UnoPlayerState,
  card: UnoCard,
  chosenColor: UnoColor | undefined,
  declareUno: boolean | undefined,
  isJumpIn: boolean,
  events: UnoDomainEvent[],
): void {
  const activeColor: UnoColor = card.color === 'wild' ? (chosenColor ?? 'red') : card.color;
  const hadPreviousActiveColor = actor.hand.some((c) => c.color === next.activeColor);

  // Clear other players' expired UNO vulnerability once a new card is played
  for (const p of next.players) {
    if (p.id !== actor.id) p.unoVulnerable = false;
  }

  // Remove card from hand & push onto discard pile
  const idx = actor.hand.findIndex((c) => c.id === card.id);
  if (idx >= 0) actor.hand.splice(idx, 1);
  next.discardPile.push(card);
  next.activeColor = activeColor;
  next.drawnCardId = null;
  next.turnCount += 1;

  events.push({
    type: 'CARD_PLAYED',
    playerId: actor.id,
    card,
    activeColor,
    ...(isJumpIn ? { isJumpIn: true } : {}),
  });

  // Handle UNO declaration / vulnerability when dropping to 1 card
  if (actor.hand.length === 1) {
    if (declareUno || actor.saidUno) {
      actor.saidUno = true;
      actor.unoVulnerable = false;
      events.push({ type: 'UNO_CALLED', playerId: actor.id });
    } else {
      actor.saidUno = false;
      actor.unoVulnerable = true;
    }
  } else {
    actor.saidUno = false;
    actor.unoVulnerable = false;
  }

  // Immediate victory if hand reaches 0
  if (actor.hand.length === 0) {
    next.phase = 'FINISHED';
    next.winnerIds = [actor.id];
    next.pendingDrawCount = 0;
    next.pendingDrawKind = null;
    next.wild4Challenge = null;
    next.lastActionNote = `${actor.name} 打出最后一张牌，赢下本局 UNO!`;
    events.push({ type: 'GAME_FINISHED', winnerIds: next.winnerIds });
    return;
  }

  const activeCount = getActivePlayers(next).length;

  // Seven-Zero DLC: 0 rotates all active hands in current direction
  if (next.enabledDlcs.includes('seven_zero') && card.kind === 'number' && card.value === 0 && activeCount >= 2) {
    const active = getActivePlayers(next);
    const hands = active.map((p) => p.hand);
    for (let i = 0; i < active.length; i += 1) {
      const sourceIdx = (i - next.direction + active.length) % active.length;
      active[i].hand = hands[sourceIdx];
      active[i].saidUno = active[i].hand.length === 1;
      active[i].unoVulnerable = false;
    }
    next.lastActionNote = `${actor.name} 打出 0！全桌手牌顺移轮换！`;
    events.push({ type: 'HANDS_ROTATED', direction: next.direction });
    next.phase = 'PLAY_TURN';
    next.currentTurnPlayerId = getNextActivePlayerId(next, actor.id, 1);
    return;
  }

  // Seven-Zero DLC: 7 lets actor pick an opponent to swap hands with
  if (next.enabledDlcs.includes('seven_zero') && card.kind === 'number' && card.value === 7 && activeCount >= 2) {
    next.phase = 'CHOOSE_SWAP_TARGET';
    next.currentTurnPlayerId = actor.id;
    next.lastActionNote = `${actor.name} 打出 7！请选择要交换手牌的对手`;
    return;
  }

  // Action cards
  if (card.kind === 'reverse') {
    if (activeCount === 2) {
      // Official 2-player rule: Reverse acts like Skip
      const skipped = getNextActivePlayerId(next, actor.id, 1);
      events.push({ type: 'PLAYER_SKIPPED', playerId: skipped });
      next.phase = 'PLAY_TURN';
      next.currentTurnPlayerId = actor.id;
      next.lastActionNote = `${actor.name} 反转跳过对手，继续出牌！`;
      return;
    }
    next.direction = (next.direction * -1) as UnoDirection;
    events.push({ type: 'DIRECTION_REVERSED', direction: next.direction });
    next.phase = 'PLAY_TURN';
    next.currentTurnPlayerId = getNextActivePlayerId(next, actor.id, 1);
    next.lastActionNote = `${actor.name} 反转了出牌方向！`;
    return;
  }

  if (card.kind === 'skip') {
    const skipped = getNextActivePlayerId(next, actor.id, 1);
    events.push({ type: 'PLAYER_SKIPPED', playerId: skipped });
    next.phase = 'PLAY_TURN';
    next.currentTurnPlayerId = getNextActivePlayerId(next, actor.id, 2);
    const skippedName = getPlayer(next, skipped)?.name ?? '';
    next.lastActionNote = `${actor.name} 跳过了 ${skippedName} 的回合！`;
    return;
  }

  if (card.kind === 'draw_two') {
    next.pendingDrawCount = (next.pendingDrawCount || 0) + 2;
    next.pendingDrawKind = 'draw_two';
    next.wild4Challenge = null;
    next.phase = 'PENALTY_RESPONSE';
    next.currentTurnPlayerId = getNextActivePlayerId(next, actor.id, 1);
    next.lastActionNote = `${actor.name} 甩出 +2（当前累计罚摸 ${next.pendingDrawCount} 张）！`;
    return;
  }

  if (card.kind === 'wild_draw_four') {
    const wasFresh = next.pendingDrawCount === 0;
    next.pendingDrawCount = (next.pendingDrawCount || 0) + 4;
    next.pendingDrawKind = 'wild_draw_four';
    next.wild4Challenge = wasFresh
      ? { offenderId: actor.id, wasBluffing: hadPreviousActiveColor }
      : null;
    next.phase = 'PENALTY_RESPONSE';
    next.currentTurnPlayerId = getNextActivePlayerId(next, actor.id, 1);
    next.lastActionNote = `${actor.name} 甩出 +4 变色（累计罚摸 ${next.pendingDrawCount} 张）！`;
    return;
  }

  // Standard number or Wild card
  next.phase = 'PLAY_TURN';
  next.currentTurnPlayerId = getNextActivePlayerId(next, actor.id, 1);
  next.lastActionNote = isJumpIn
    ? `${actor.name} 极速抢打成功！`
    : `${actor.name} 打出了一张牌`;
}

export const unoModule: IGameModule<UnoFullState, UnoCommand, UnoPlayerView, UnoDomainEvent> = {
  metadata: {
    gameId: 'uno',
    name: 'UNO! 优诺',
    minPlayers: 2,
    maxPlayers: 8,
    estimatedMinutes: 15,
    description:
      '风靡全球的经典四色聚会卡牌（2-8人）：匹配花色数字、功能牌反转跳过、喊 UNO 与抓漏 +2、+4 质疑，支持叠加 / 7-0 换牌 / 抢打 / 摸到底 4 大派对扩展！',
    availableDlcs: [...UNO_DLCS],
  },

  commandSchema: UnoCommandSchema,

  setupGame(players: GamePlayerSetup[], options: Record<string, unknown>, rng: SeededRNG): UnoFullState {
    const rawDlcs = Array.isArray(options.enabledDlcs) ? options.enabledDlcs : [];
    const validIds = new Set<string>(UNO_DLCS.map((d) => d.dlcId));
    const enabledDlcs = rawDlcs.filter((d): d is UnoDlcId => typeof d === 'string' && validIds.has(d));

    const deck = rng.shuffle(createStandardUnoDeck());
    const playerStates: UnoPlayerState[] = players.map((p) => ({
      id: p.id,
      name: p.name,
      seatIndex: p.seatIndex,
      hand: deck.splice(0, 7),
      saidUno: false,
      unoVulnerable: false,
      eliminated: false,
    }));

    // Pick a fair starting number card onto the discard pile
    let startIdx = deck.findIndex((c: UnoCard) => c.kind === 'number');
    if (startIdx < 0) startIdx = 0;
    const [startCard] = deck.splice(startIdx, 1);
    const activeColor: UnoColor =
      startCard.color === 'wild' ? UNO_COLORS[0] : startCard.color;

    const state: UnoFullState = {
      gameId: 'uno',
      seq: 0,
      rngSeed: rng.getSeed(),
      rngCursor: rng.getCursor(),
      enabledDlcs,
      phase: 'PLAY_TURN',
      turnCount: 1,
      direction: 1,
      currentTurnPlayerId: playerStates[0].id,
      activeColor,
      drawPile: deck,
      discardPile: [startCard],
      pendingDrawCount: 0,
      pendingDrawKind: null,
      wild4Challenge: null,
      drawnCardId: null,
      lastActionNote: `开局亮牌！轮到 ${playerStates[0].name} 先手出牌`,
      players: playerStates,
      winnerIds: [],
      pendingInteraction: {
        phase: 'PLAY_TURN',
        expectedActors: [playerStates[0].id],
        kind: 'TURN_ACTION',
        context: {},
      },
    };
    state.pendingInteraction = buildPendingInteraction(state);
    return state;
  },

  validateCommand(
    state: UnoFullState,
    actorId: string,
    command: UnoCommand,
  ): ValidationResult {
    if (state.phase === 'FINISHED') {
      return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '本局 UNO 已结束' };
    }
    const actor = getPlayer(state, actorId);
    if (!actor || actor.eliminated) {
      return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '你已出局或不在当前牌局中' };
    }

    const topDiscard = state.discardPile[state.discardPile.length - 1];

    if (command.type === 'CALL_UNO') {
      const canCall =
        actor.unoVulnerable ||
        (state.currentTurnPlayerId === actorId && actor.hand.length === 2 && !actor.saidUno);
      if (!canCall) {
        return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '当前无需喊 UNO' };
      }
      return { valid: true };
    }

    if (command.type === 'CATCH_UNO') {
      const target = getPlayer(state, command.targetPlayerId);
      if (!target || target.id === actorId || !target.unoVulnerable) {
        return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '该玩家当前不可抓漏' };
      }
      return { valid: true };
    }

    if (command.type === 'JUMP_IN') {
      if (!state.enabledDlcs.includes('jump_in') || state.phase !== 'PLAY_TURN') {
        return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '当前未开启极速抢打或非常规出牌阶段' };
      }
      if (state.currentTurnPlayerId === actorId) {
        return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '现在本来就是你的回合，请直接出牌' };
      }
      const card = actor.hand.find((c) => c.id === command.cardId);
      if (!card || !isExactJumpInMatch(card, topDiscard)) {
        return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '抢打必须与桌面顶牌颜色和图案完全相同' };
      }
      return { valid: true };
    }

    if (state.currentTurnPlayerId !== actorId) {
      return { valid: false, errorCode: ErrorCode.NOT_YOUR_TURN, errorMessage: '尚未轮到你的回合' };
    }

    switch (command.type) {
      case 'PLAY_CARD': {
        const card = actor.hand.find((c) => c.id === command.cardId);
        if (!card) {
          return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '你手中没有这张牌' };
        }
        if (card.color === 'wild' && !command.chosenColor) {
          return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '打出万能牌必须指定新颜色' };
        }
        if (state.phase === 'PLAY_TURN') {
          if (!canPlayCardOn(card, topDiscard, state.activeColor)) {
            return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '该牌与当前颜色或数字/符号不匹配' };
          }
          return { valid: true };
        }
        if (state.phase === 'PENALTY_RESPONSE') {
          if (!state.enabledDlcs.includes('stacking')) {
            return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '本局未开启火力叠加扩展' };
          }
          if (!canStackPenaltyCard(card, state.pendingDrawKind)) {
            return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '该牌无法叠加当前罚摸惩罚' };
          }
          return { valid: true };
        }
        return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '当前阶段不能直接出牌' };
      }

      case 'DRAW_CARD': {
        if (state.phase !== 'PLAY_TURN') {
          return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '当前阶段不能主动摸牌' };
        }
        return { valid: true };
      }

      case 'PLAY_DRAWN_CARD': {
        if (state.phase !== 'DRAWN_PLAY_OR_PASS' || !state.drawnCardId) {
          return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '当前没有刚摸到的可打出牌' };
        }
        const card = actor.hand.find((c) => c.id === state.drawnCardId);
        if (!card || !canPlayCardOn(card, topDiscard, state.activeColor)) {
          return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '刚摸到的牌无法打出' };
        }
        if (card.color === 'wild' && !command.chosenColor) {
          return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '打出万能牌必须指定新颜色' };
        }
        return { valid: true };
      }

      case 'PASS_AFTER_DRAW': {
        if (state.phase !== 'DRAWN_PLAY_OR_PASS') {
          return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '当前阶段不能跳过' };
        }
        return { valid: true };
      }

      case 'ACCEPT_PENALTY': {
        if (state.phase !== 'PENALTY_RESPONSE') {
          return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '当前没有待结算的罚摸惩罚' };
        }
        return { valid: true };
      }

      case 'CHALLENGE_WILD4': {
        if (state.phase !== 'PENALTY_RESPONSE' || !state.wild4Challenge || state.pendingDrawCount !== 4) {
          return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '当前无法发起 +4 质疑' };
        }
        return { valid: true };
      }

      case 'CHOOSE_SWAP_TARGET': {
        if (state.phase !== 'CHOOSE_SWAP_TARGET') {
          return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '当前并非 7 号牌换牌阶段' };
        }
        const target = getPlayer(state, command.targetPlayerId);
        if (!target || target.eliminated || target.id === actorId) {
          return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '请选择一名存活的其他玩家互换手牌' };
        }
        return { valid: true };
      }
    }
  },

  applyCommand(
    state: UnoFullState,
    actorId: string,
    command: UnoCommand,
    rng: SeededRNG,
  ): ApplyResult<UnoFullState, UnoDomainEvent> {
    const next = cloneState(state);
    next.seq += 1;
    const events: UnoDomainEvent[] = [];
    const actor = getPlayer(next, actorId)!;
    const topDiscard = next.discardPile[next.discardPile.length - 1];

    switch (command.type) {
      case 'CALL_UNO': {
        actor.saidUno = true;
        actor.unoVulnerable = false;
        next.lastActionNote = `${actor.name} 高喊「UNO!」`;
        events.push({ type: 'UNO_CALLED', playerId: actor.id });
        break;
      }

      case 'CATCH_UNO': {
        const target = getPlayer(next, command.targetPlayerId)!;
        target.unoVulnerable = false;
        const drawn = drawCardsForPlayer(next, target, 2, rng);
        next.lastActionNote = `${actor.name} 抓漏成功！${target.name} 忘喊 UNO 被罚摸 ${drawn.length} 张！`;
        events.push({ type: 'UNO_CAUGHT', catcherId: actor.id, targetId: target.id });
        events.push({ type: 'CARDS_DRAWN', playerId: target.id, count: drawn.length, reason: 'CATCH_UNO' });
        checkNoMercyElimination(next, target, events);
        break;
      }

      case 'JUMP_IN': {
        const card = actor.hand.find((c) => c.id === command.cardId)!;
        finalizeCardPlay(next, actor, card, undefined, command.declareUno, true, events);
        break;
      }

      case 'PLAY_CARD': {
        const card = actor.hand.find((c) => c.id === command.cardId)!;
        finalizeCardPlay(next, actor, card, command.chosenColor, command.declareUno, false, events);
        break;
      }

      case 'DRAW_CARD': {
        // Clear any expired vulnerability when turn player acts
        for (const p of next.players) p.unoVulnerable = false;

        const maxDraws = next.enabledDlcs.includes('no_mercy') ? NO_MERCY_MAX_CHAIN_DRAW : 1;
        let drawnTotal = 0;
        let playableDrawn: UnoCard | null = null;

        for (let i = 0; i < maxDraws; i += 1) {
          const cards = drawCardsForPlayer(next, actor, 1, rng);
          if (cards.length === 0) break;
          drawnTotal += 1;
          if (canPlayCardOn(cards[0], topDiscard, next.activeColor)) {
            playableDrawn = cards[0];
            break;
          }
          if (checkNoMercyElimination(next, actor, events)) {
            break;
          }
        }

        if (drawnTotal > 0) {
          events.push({ type: 'CARDS_DRAWN', playerId: actor.id, count: drawnTotal, reason: 'VOLUNTARY' });
        }

        if (next.phase === 'FINISHED') break;

        if (actor.eliminated) {
          next.phase = 'PLAY_TURN';
          next.currentTurnPlayerId = getNextActivePlayerId(next, actor.id, 1);
          break;
        }

        if (playableDrawn) {
          next.phase = 'DRAWN_PLAY_OR_PASS';
          next.drawnCardId = playableDrawn.id;
          next.lastActionNote = `${actor.name} 摸到了可打出的牌！`;
        } else {
          next.phase = 'PLAY_TURN';
          next.drawnCardId = null;
          next.currentTurnPlayerId = getNextActivePlayerId(next, actor.id, 1);
          next.lastActionNote = `${actor.name} 摸了 ${drawnTotal} 张牌，回合结束`;
        }
        break;
      }

      case 'PLAY_DRAWN_CARD': {
        const card = actor.hand.find((c) => c.id === next.drawnCardId)!;
        finalizeCardPlay(next, actor, card, command.chosenColor, command.declareUno, false, events);
        break;
      }

      case 'PASS_AFTER_DRAW': {
        next.phase = 'PLAY_TURN';
        next.drawnCardId = null;
        next.currentTurnPlayerId = getNextActivePlayerId(next, actor.id, 1);
        next.lastActionNote = `${actor.name} 保留了刚摸的牌`;
        break;
      }

      case 'ACCEPT_PENALTY': {
        const count = next.pendingDrawCount;
        const drawn = drawCardsForPlayer(next, actor, count, rng);
        next.pendingDrawCount = 0;
        next.pendingDrawKind = null;
        next.wild4Challenge = null;
        events.push({ type: 'CARDS_DRAWN', playerId: actor.id, count: drawn.length, reason: 'PENALTY' });
        const finished = checkNoMercyElimination(next, actor, events);
        if (!finished) {
          next.phase = 'PLAY_TURN';
          next.currentTurnPlayerId = getNextActivePlayerId(next, actor.id, 1);
          next.lastActionNote = `${actor.name} 领罚摸了 ${drawn.length} 张牌并跳过回合`;
        }
        break;
      }

      case 'CHALLENGE_WILD4': {
        const challenge = next.wild4Challenge!;
        const offender = getPlayer(next, challenge.offenderId)!;
        next.pendingDrawCount = 0;
        next.pendingDrawKind = null;
        next.wild4Challenge = null;

        if (challenge.wasBluffing) {
          const drawn = drawCardsForPlayer(next, offender, 4, rng);
          events.push({
            type: 'WILD4_CHALLENGED',
            challengerId: actor.id,
            offenderId: offender.id,
            wasBluffing: true,
            penalizedPlayerId: offender.id,
            drawCount: drawn.length,
          });
          events.push({ type: 'CARDS_DRAWN', playerId: offender.id, count: drawn.length, reason: 'CHALLENGE' });
          const finished = checkNoMercyElimination(next, offender, events);
          if (!finished) {
            next.phase = 'PLAY_TURN';
            next.currentTurnPlayerId = actor.id;
            next.lastActionNote = `${actor.name} 质疑成功！${offender.name} 偷打 +4 自罚 4 张！`;
          }
        } else {
          const drawn = drawCardsForPlayer(next, actor, 6, rng);
          events.push({
            type: 'WILD4_CHALLENGED',
            challengerId: actor.id,
            offenderId: offender.id,
            wasBluffing: false,
            penalizedPlayerId: actor.id,
            drawCount: drawn.length,
          });
          events.push({ type: 'CARDS_DRAWN', playerId: actor.id, count: drawn.length, reason: 'CHALLENGE' });
          const finished = checkNoMercyElimination(next, actor, events);
          if (!finished) {
            next.phase = 'PLAY_TURN';
            next.currentTurnPlayerId = getNextActivePlayerId(next, actor.id, 1);
            next.lastActionNote = `${actor.name} 质疑失败！被重罚摸 6 张并跳过回合！`;
          }
        }
        break;
      }

      case 'CHOOSE_SWAP_TARGET': {
        const target = getPlayer(next, command.targetPlayerId)!;
        const temp = actor.hand;
        actor.hand = target.hand;
        target.hand = temp;
        actor.saidUno = actor.hand.length === 1;
        actor.unoVulnerable = false;
        target.saidUno = target.hand.length === 1;
        target.unoVulnerable = false;
        events.push({ type: 'HANDS_SWAPPED', playerA: actor.id, playerB: target.id });
        next.phase = 'PLAY_TURN';
        next.currentTurnPlayerId = getNextActivePlayerId(next, actor.id, 1);
        next.lastActionNote = `${actor.name} 与 ${target.name} 互换了全部手牌！`;
        break;
      }
    }

    next.rngCursor = rng.getCursor();
    next.pendingInteraction = buildPendingInteraction(next);
    return { nextState: next, events };
  },

  projectViewForPlayer(state: UnoFullState, playerId: string): UnoPlayerView {
    const isFinished = state.phase === 'FINISHED';
    const topDiscard = state.discardPile[state.discardPile.length - 1];
    const recentDiscards = state.discardPile.slice(-4);

    return {
      gameId: 'uno',
      seq: state.seq,
      enabledDlcs: [...state.enabledDlcs],
      phase: state.phase,
      turnCount: state.turnCount,
      direction: state.direction,
      currentTurnPlayerId: state.currentTurnPlayerId,
      activeColor: state.activeColor,
      topDiscard,
      recentDiscards,
      drawPileCount: state.drawPile.length,
      discardPileCount: state.discardPile.length,
      pendingDrawCount: state.pendingDrawCount,
      pendingDrawKind: state.pendingDrawKind,
      lastActionNote: state.lastActionNote,
      drawnCardId: state.currentTurnPlayerId === playerId ? state.drawnCardId : null,
      pendingInteraction: state.pendingInteraction,
      players: state.players.map((p) => ({
        playerId: p.id,
        name: p.name,
        seatIndex: p.seatIndex,
        handCount: p.hand.length,
        saidUno: p.saidUno,
        unoVulnerable: p.unoVulnerable,
        eliminated: p.eliminated,
        hand: p.id === playerId || isFinished ? [...p.hand] : null,
      })),
      winnerIds: [...state.winnerIds],
      availableActions: computeAvailableActions(state, playerId),
    };
  },

  projectViewForSpectator(state: UnoFullState): UnoPlayerView {
    const isFinished = state.phase === 'FINISHED';
    const topDiscard = state.discardPile[state.discardPile.length - 1];
    const recentDiscards = state.discardPile.slice(-4);

    return {
      gameId: 'uno',
      seq: state.seq,
      enabledDlcs: [...state.enabledDlcs],
      phase: state.phase,
      turnCount: state.turnCount,
      direction: state.direction,
      currentTurnPlayerId: state.currentTurnPlayerId,
      activeColor: state.activeColor,
      topDiscard,
      recentDiscards,
      drawPileCount: state.drawPile.length,
      discardPileCount: state.discardPile.length,
      pendingDrawCount: state.pendingDrawCount,
      pendingDrawKind: state.pendingDrawKind,
      lastActionNote: state.lastActionNote,
      drawnCardId: null,
      pendingInteraction: state.pendingInteraction,
      players: state.players.map((p) => ({
        playerId: p.id,
        name: p.name,
        seatIndex: p.seatIndex,
        handCount: p.hand.length,
        saidUno: p.saidUno,
        unoVulnerable: p.unoVulnerable,
        eliminated: p.eliminated,
        hand: isFinished ? [...p.hand] : null,
      })),
      winnerIds: [...state.winnerIds],
      availableActions: null,
    };
  },

  extractMatchResult(state: UnoFullState): MatchSummary | null {
    if (state.phase !== 'FINISHED') return null;

    const totalOpponentPoints = state.players
      .filter((p) => !state.winnerIds.includes(p.id))
      .reduce((sum, p) => sum + p.hand.reduce((s, c) => s + c.points, 0), 0);

    const sorted = [...state.players].sort((a, b) => {
      const aWin = state.winnerIds.includes(a.id) ? 0 : 1;
      const bWin = state.winnerIds.includes(b.id) ? 0 : 1;
      if (aWin !== bWin) return aWin - bWin;
      if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1;
      if (a.hand.length !== b.hand.length) return a.hand.length - b.hand.length;
      const aPts = a.hand.reduce((s, c) => s + c.points, 0);
      const bPts = b.hand.reduce((s, c) => s + c.points, 0);
      return aPts - bPts;
    });

    const rankings: PlayerRankEntry[] = sorted.map((p, idx) => {
      const isWinner = state.winnerIds.includes(p.id);
      const handPts = p.hand.reduce((s, c) => s + c.points, 0);
      return {
        playerId: p.id,
        nickname: p.name,
        rank: idx + 1,
        score: isWinner ? Math.max(10, totalOpponentPoints) : 0,
        breakdown: {
          剩余手牌: p.hand.length,
          手牌罚分: handPts,
          状态: isWinner ? '优诺获胜' : p.eliminated ? '爆牌出局' : '余牌',
        },
      };
    });

    return {
      gameId: 'uno',
      winnerIds: [...state.winnerIds],
      rankings,
      totalTurnsOrDays: state.turnCount,
      finishedAt: '',
    };
  },
};
