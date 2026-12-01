import {
  ErrorCode,
  GEM_COLORS,
  SPLENDOR_CITY_TILES,
  SPLENDOR_DEVELOPMENT_CARDS,
  SPLENDOR_DLC_IDS,
  SPLENDOR_DLCS,
  SPLENDOR_NOBLES,
  SPLENDOR_ORIENT_CARDS,
  SplendorCommandSchema,
  TOKEN_COLORS,
  type CardTier,
  type MatchSummary,
  type OrientCard,
  type SplendorCardAny,
  type SplendorCommand,
  type SplendorDlcId,
  type SplendorDomainEvent,
  type SplendorPlayerView,
  type TokenBag,
} from '@deskgame/shared';
import type {
  ApplyResult,
  GamePlayerSetup,
  IGameModule,
  SeededRNG,
  ValidationResult,
} from '../../engine/types.js';
import {
  canAffordCard,
  computeAvailableActions,
  computeDefaultPayment,
  computeSplendorWinners,
  createInitialBank,
  findNewlyQualifyingTradingPosts,
  findQualifyingCities,
  findQualifyingNobles,
  getAllVisibleMarketCards,
  getPlayerBonuses,
  getPlayerPoints,
  getTotalTokens,
  isCardBlockedByOpponentStronghold,
  validateExplicitPayment,
} from './helpers.js';
import {
  createEmptyTokenBag,
  createEmptyTradingPostOwners,
  type SplendorFullState,
  type SplendorPlayerState,
} from './state.js';

function fail(errorCode: string, errorMessage: string): ValidationResult {
  return { valid: false, errorCode, errorMessage };
}

function findMarketCard(
  state: Readonly<SplendorFullState>,
  cardId: string,
): { tier: CardTier; deckType: 'BASE' | 'ORIENT'; index: number; card: SplendorCardAny } | null {
  for (const tier of [1, 2, 3] as const) {
    const baseIdx = state.market[tier].visible.findIndex((c) => c.id === cardId);
    if (baseIdx !== -1) {
      return { tier, deckType: 'BASE', index: baseIdx, card: state.market[tier].visible[baseIdx] };
    }
    const orientIdx = state.market[tier].orientVisible.findIndex((c) => c.id === cardId);
    if (orientIdx !== -1) {
      return {
        tier,
        deckType: 'ORIENT',
        index: orientIdx,
        card: { ...state.market[tier].orientVisible[orientIdx], deckType: 'ORIENT' },
      };
    }
  }
  return null;
}

function flushPendingRefills(next: SplendorFullState): void {
  while (next.pendingRefills.length > 0) {
    const refill = next.pendingRefills.shift()!;
    const tierState = next.market[refill.tier];
    if (refill.deckType === 'BASE') {
      const replacement = tierState.deck.shift();
      if (replacement) tierState.visible.push(replacement);
    } else {
      const replacement = tierState.orientDeck.shift();
      if (replacement) tierState.orientVisible.push(replacement);
    }
  }
}

function clearStrongholdsOnCard(next: SplendorFullState, cardId: string): void {
  const sh = next.strongholdsOnMarket[cardId];
  if (!sh) return;
  const owner = next.players.find((p) => p.id === sh.ownerId);
  if (owner) {
    owner.remainingStrongholds += sh.count;
  }
  delete next.strongholdsOnMarket[cardId];
}

function applyCardGainEffects(
  next: SplendorFullState,
  player: SplendorPlayerState,
  card: SplendorCardAny,
  isPrimaryPurchase: boolean,
  events: SplendorDomainEvent[],
): void {
  if (card.deckType === 'ORIENT') {
    if (card.effect === 'DOUBLE_GOLD') {
      player.doubleGoldCards.push(card);
    } else {
      player.purchasedCards.push(card);
    }

    const extraSteps = [];
    if (card.effect === 'SATCHEL' || card.effect === 'SATCHEL_CASCADE_1') {
      extraSteps.push({ kind: 'CHOOSE_SATCHEL_COLOR' as const, cardId: card.id });
    }
    if (card.effect === 'RESERVE_NOBLE' && next.nobles.length > 0) {
      extraSteps.push({ kind: 'RESERVE_NOBLE' as const });
    }
    if (card.effect === 'SATCHEL_CASCADE_1') {
      extraSteps.push({ kind: 'TAKE_FREE_CARD' as const, tier: 1 as const });
    }
    if (card.effect === 'CASCADE_2') {
      extraSteps.push({ kind: 'TAKE_FREE_CARD' as const, tier: 2 as const });
    }
    // Prepend cascade/orient immediate steps so chained free cards resolve in LIFO order
    if (extraSteps.length > 0) {
      next.postActionQueue.unshift(...extraSteps);
    }
  } else {
    player.purchasedCards.push(card);
  }

  if (
    isPrimaryPurchase &&
    player.tradingPosts.includes('tp_extra_gem_on_buy') &&
    GEM_COLORS.some((c) => next.bank[c] > 0)
  ) {
    next.postActionQueue.push({ kind: 'TAKE_BONUS_GEM', reason: 'BUY_EXTRA' });
  }

  if (isPrimaryPurchase && next.enabledDlcs.includes('strongholds')) {
    next.postActionQueue.push({ kind: 'STRONGHOLD_ACTION' });
  }
  void events;
}

function runPostActionPipeline(
  next: SplendorFullState,
  player: SplendorPlayerState,
  events: SplendorDomainEvent[],
): void {
  while (next.postActionQueue.length > 0) {
    const step = next.postActionQueue[0];

    if (step.kind === 'CHOOSE_SATCHEL_COLOR') {
      const bonuses = getPlayerBonuses(player);
      const validColors = GEM_COLORS.filter((c) => bonuses[c] > 0);
      if (validColors.length === 0) {
        next.postActionQueue.shift();
        continue;
      }
      next.phase = 'CHOOSE_SATCHEL_COLOR';
      next.pendingInteraction = {
        phase: 'CHOOSE_SATCHEL_COLOR',
        expectedActors: [player.id],
        kind: 'FORCED_CHOICE',
        context: { cardId: step.cardId, selectableColors: validColors },
      };
      return;
    }

    if (step.kind === 'RESERVE_NOBLE') {
      if (next.nobles.length === 0) {
        next.postActionQueue.shift();
        continue;
      }
      next.phase = 'RESERVE_NOBLE';
      next.pendingInteraction = {
        phase: 'RESERVE_NOBLE',
        expectedActors: [player.id],
        kind: 'FORCED_CHOICE',
        context: { reservableNobleIds: next.nobles.map((n) => n.id) },
      };
      return;
    }

    if (step.kind === 'TAKE_FREE_CARD') {
      const bonuses = getPlayerBonuses(player);
      const hasBonus = GEM_COLORS.some((c) => bonuses[c] > 0);
      const candidates = getAllVisibleMarketCards(next, step.tier).filter((c) => {
        if (isCardBlockedByOpponentStronghold(next, c.id, player.id)) return false;
        if (c.deckType === 'ORIENT' && c.effect === 'SATCHEL' && !hasBonus) return false;
        return true;
      });
      if (candidates.length === 0) {
        next.postActionQueue.shift();
        continue;
      }
      next.phase = 'TAKE_FREE_CARD';
      next.pendingInteraction = {
        phase: 'TAKE_FREE_CARD',
        expectedActors: [player.id],
        kind: 'FORCED_CHOICE',
        context: { tier: step.tier, freeTakeCardIds: candidates.map((c) => c.id) },
      };
      return;
    }

    if (step.kind === 'TAKE_BONUS_GEM') {
      const available = GEM_COLORS.filter(
        (c) => next.bank[c] > 0 && c !== step.excludedColor,
      );
      if (available.length === 0) {
        next.postActionQueue.shift();
        continue;
      }
      next.phase = 'TAKE_BONUS_GEM';
      next.pendingInteraction = {
        phase: 'TAKE_BONUS_GEM',
        expectedActors: [player.id],
        kind: 'FORCED_CHOICE',
        context: { reason: step.reason, selectableColors: available },
      };
      return;
    }

    if (step.kind === 'STRONGHOLD_ACTION') {
      const visible = getAllVisibleMarketCards(next);
      const canPlace =
        player.remainingStrongholds > 0 &&
        visible.some((c) => !isCardBlockedByOpponentStronghold(next, c.id, player.id));
      const canRemove = visible.some((c) =>
        isCardBlockedByOpponentStronghold(next, c.id, player.id),
      );
      if (!canPlace && !canRemove) {
        next.postActionQueue.shift();
        flushPendingRefills(next);
        continue;
      }
      next.phase = 'STRONGHOLD_ACTION';
      next.pendingInteraction = {
        phase: 'STRONGHOLD_ACTION',
        expectedActors: [player.id],
        kind: 'FORCED_CHOICE',
        context: { remainingStrongholds: player.remainingStrongholds },
      };
      return;
    }
  }

  flushPendingRefills(next);

  const totalTokens = getTotalTokens(player.tokens);
  if (totalTokens > 10) {
    next.phase = 'DISCARD_GEMS';
    next.pendingInteraction = {
      phase: 'DISCARD_GEMS',
      expectedActors: [player.id],
      kind: 'FORCED_CHOICE',
      context: { mustDiscardCount: totalTokens - 10 },
    };
    return;
  }

  resolveNoblesCitiesTradingAndAdvance(next, player, events);
}

function claimTradingPosts(
  next: SplendorFullState,
  player: SplendorPlayerState,
  events: SplendorDomainEvent[],
): void {
  const newPosts = findNewlyQualifyingTradingPosts(next, player);
  for (const tp of newPosts) {
    player.tradingPosts.push(tp.id);
    next.tradingPostOwners[tp.id].push(player.id);
    events.push({
      type: 'TRADING_POST_CLAIMED',
      playerId: player.id,
      tradingPostId: tp.id,
      name: tp.name,
    });
  }
}

function resolveNoblesCitiesTradingAndAdvance(
  next: SplendorFullState,
  player: SplendorPlayerState,
  events: SplendorDomainEvent[],
): void {
  if (next.enabledDlcs.includes('cities')) {
    claimTradingPosts(next, player, events);
    const qualifyingCities = findQualifyingCities(next, player);
    if (qualifyingCities.length === 1) {
      const city = qualifyingCities[0];
      next.cities = next.cities.filter((c) => c.id !== city.id);
      player.cities.push(city);
      events.push({
        type: 'CITY_CLAIMED',
        playerId: player.id,
        cityId: city.id,
        cityName: city.name,
      });
      claimTradingPosts(next, player, events);
    } else if (qualifyingCities.length >= 2) {
      next.phase = 'CHOOSE_CITY';
      next.pendingInteraction = {
        phase: 'CHOOSE_CITY',
        expectedActors: [player.id],
        kind: 'FORCED_CHOICE',
        context: { selectableCityIds: qualifyingCities.map((c) => c.id) },
      };
      return;
    }
  } else {
    const qualifying = findQualifyingNobles(next, player);
    if (qualifying.length === 1) {
      const noble = qualifying[0];
      next.nobles = next.nobles.filter((n) => n.id !== noble.id);
      player.reservedNobles = player.reservedNobles.filter((n) => n.id !== noble.id);
      player.nobles.push(noble);
      events.push({
        type: 'NOBLE_VISITED',
        playerId: player.id,
        nobleId: noble.id,
        nobleName: noble.name,
      });
    } else if (qualifying.length >= 2) {
      next.phase = 'CHOOSE_NOBLE';
      next.pendingInteraction = {
        phase: 'CHOOSE_NOBLE',
        expectedActors: [player.id],
        kind: 'FORCED_CHOICE',
        context: { selectableNobleIds: qualifying.map((n) => n.id) },
      };
      return;
    }
    claimTradingPosts(next, player, events);
  }

  advanceTurnOrFinish(next, player, events);
}

function advanceTurnOrFinish(
  next: SplendorFullState,
  player: SplendorPlayerState,
  events: SplendorDomainEvent[],
): void {
  const hasCities = next.enabledDlcs.includes('cities');
  if (!next.finalRoundTriggered) {
    const triggered = hasCities
      ? player.cities.length > 0
      : getPlayerPoints(player) >= 15;
    if (triggered) {
      next.finalRoundTriggered = true;
      events.push({ type: 'FINAL_ROUND_TRIGGERED', triggeredByPlayerId: player.id });
    }
  }

  const isLastSeat = next.currentTurnIndex === next.players.length - 1;
  if (isLastSeat && next.finalRoundTriggered) {
    next.phase = 'FINISHED';
    next.winnerIds = computeSplendorWinners(next);
    next.pendingInteraction = {
      phase: 'FINISHED',
      expectedActors: [],
      kind: 'TURN_ACTION',
      context: { winnerIds: next.winnerIds },
    };
    events.push({ type: 'GAME_FINISHED', winnerIds: next.winnerIds });
    return;
  }

  const nextSeat = (next.currentTurnIndex + 1) % next.players.length;
  if (nextSeat === 0) {
    next.round += 1;
  }
  next.currentTurnIndex = nextSeat;
  next.phase = 'MAIN_ACTION';
  const nextPlayer = next.players[nextSeat];
  next.pendingInteraction = {
    phase: 'MAIN_ACTION',
    expectedActors: [nextPlayer.id],
    kind: 'TURN_ACTION',
    context: { round: next.round },
  };
}

function projectView(
  state: Readonly<SplendorFullState>,
  viewerId: string | null,
): SplendorPlayerView {
  const currentPlayer = state.players[state.currentTurnIndex];
  const strongholdsOnMarket: SplendorPlayerView['strongholdsOnMarket'] = {};
  for (const [cardId, sh] of Object.entries(state.strongholdsOnMarket)) {
    strongholdsOnMarket[cardId] = { ownerId: sh.ownerId, count: sh.count };
  }

  return {
    gameId: 'splendor',
    seq: state.seq,
    enabledDlcs: [...state.enabledDlcs],
    phase: state.phase,
    round: state.round,
    finalRoundTriggered: state.finalRoundTriggered,
    currentTurnPlayerId: currentPlayer.id,
    pendingInteraction: state.pendingInteraction,
    bank: { ...state.bank },
    nobles: state.nobles.map((n) => ({ ...n, requirements: { ...n.requirements } })),
    cities: state.cities.map((c) => ({ ...c, requirements: { ...c.requirements } })),
    tradingPostOwners: {
      tp_extra_gem_on_buy: [...state.tradingPostOwners.tp_extra_gem_on_buy],
      tp_bonus_gem_on_same: [...state.tradingPostOwners.tp_bonus_gem_on_same],
      tp_double_gold: [...state.tradingPostOwners.tp_double_gold],
      tp_five_points: [...state.tradingPostOwners.tp_five_points],
      tp_coat_of_arms_points: [...state.tradingPostOwners.tp_coat_of_arms_points],
    },
    strongholdsOnMarket,
    market: {
      1: {
        visibleCards: state.market[1].visible.map((c) => ({
          id: c.id,
          tier: c.tier,
          bonus: c.bonus!,
          points: c.points,
          cost: { ...c.cost },
        })),
        deckRemainingCount: state.market[1].deck.length,
        orientVisibleCards: state.market[1].orientVisible.map((c) => ({ ...c, cost: { ...c.cost } })),
        orientDeckRemainingCount: state.market[1].orientDeck.length,
      },
      2: {
        visibleCards: state.market[2].visible.map((c) => ({
          id: c.id,
          tier: c.tier,
          bonus: c.bonus!,
          points: c.points,
          cost: { ...c.cost },
        })),
        deckRemainingCount: state.market[2].deck.length,
        orientVisibleCards: state.market[2].orientVisible.map((c) => ({ ...c, cost: { ...c.cost } })),
        orientDeckRemainingCount: state.market[2].orientDeck.length,
      },
      3: {
        visibleCards: state.market[3].visible.map((c) => ({
          id: c.id,
          tier: c.tier,
          bonus: c.bonus!,
          points: c.points,
          cost: { ...c.cost },
        })),
        deckRemainingCount: state.market[3].deck.length,
        orientVisibleCards: state.market[3].orientVisible.map((c) => ({ ...c, cost: { ...c.cost } })),
        orientDeckRemainingCount: state.market[3].orientDeck.length,
      },
    },
    players: state.players.map((p) => ({
      id: p.id,
      name: p.name,
      seatIndex: p.seatIndex,
      tokens: { ...p.tokens },
      bonuses: getPlayerBonuses(p),
      points: getPlayerPoints(p),
      purchasedCards: p.purchasedCards.map((c) => ({ ...c, cost: { ...c.cost } })),
      reservedCards: p.reservedCards.map((entry) => {
        const isOwner = viewerId !== null && viewerId === p.id;
        if (entry.isBlind && !isOwner && state.phase !== 'FINISHED') {
          return {
            masked: true,
            isBlind: true,
            deckType: entry.deckType,
            tier: entry.card.tier,
          };
        }
        return {
          masked: false,
          isBlind: entry.isBlind,
          deckType: entry.deckType,
          card: { ...entry.card, cost: { ...entry.card.cost } },
        };
      }),
      nobles: p.nobles.map((n) => ({ ...n, requirements: { ...n.requirements } })),
      reservedNobles: p.reservedNobles.map((n) => ({ ...n, requirements: { ...n.requirements } })),
      cities: p.cities.map((c) => ({ ...c, requirements: { ...c.requirements } })),
      doubleGoldCards: p.doubleGoldCards.map((c) => ({ ...c, cost: { ...c.cost } })),
      tradingPosts: [...p.tradingPosts],
      remainingStrongholds: p.remainingStrongholds,
    })),
    winnerIds: [...state.winnerIds],
    availableActions: viewerId ? computeAvailableActions(state, viewerId) : null,
  };
}

function executeCardPurchase(
  next: SplendorFullState,
  player: SplendorPlayerState,
  card: SplendorCardAny,
  source: 'MARKET' | 'RESERVED' | 'FREE_CASCADE' | 'STRONGHOLD_BONUS',
  payment: Partial<TokenBag>,
  useDoubleGoldCount: number,
  discardBonusCardIds: readonly string[],
  events: SplendorDomainEvent[],
): void {
  // Pay tokens
  for (const color of TOKEN_COLORS) {
    const amount = payment[color] ?? 0;
    if (amount > 0) {
      player.tokens[color] -= amount;
      next.bank[color] += amount;
    }
  }
  // Discard spent DOUBLE_GOLD orient cards
  for (let i = 0; i < useDoubleGoldCount; i += 1) {
    player.doubleGoldCards.pop();
  }
  // Sacrifice cards for Orient Tier 3 DISCARD_BONUSES
  if (discardBonusCardIds.length > 0) {
    for (const sacId of discardBonusCardIds) {
      const idx = player.purchasedCards.findIndex((c) => c.id === sacId);
      if (idx !== -1) {
        player.purchasedCards.splice(idx, 1);
      }
    }
  }

  events.push({
    type: 'CARD_PURCHASED',
    playerId: player.id,
    cardId: card.id,
    source,
    paid: payment,
    pointsEarned: card.points,
  });

  applyCardGainEffects(
    next,
    player,
    card,
    source === 'MARKET' || source === 'RESERVED',
    events,
  );
}

export const splendorModule: IGameModule<
  SplendorFullState,
  SplendorCommand,
  SplendorPlayerView,
  SplendorDomainEvent
> = {
  metadata: {
    gameId: 'splendor',
    name: '宝石商人（璀璨宝石）',
    minPlayers: 2,
    maxPlayers: 4,
    estimatedMinutes: 30,
    description:
      '经典德式引擎构筑桌游：收集宝石筹码、购买发展卡、招揽贵族并率先达到 15 点声望（支持城市扩展四大模块自由开关）。',
    availableDlcs: [...SPLENDOR_DLCS],
  },
  commandSchema: SplendorCommandSchema,

  validateDlcSelection(enabledDlcs: readonly string[]): ValidationResult {
    const allowed = new Set<string>(SPLENDOR_DLC_IDS);
    for (const id of enabledDlcs) {
      if (!allowed.has(id)) {
        return fail(ErrorCode.INVALID_DLC_CONFIG, `宝石商人不支持扩展模块: ${id}`);
      }
    }
    return { valid: true };
  },

  setupGame(
    players: GamePlayerSetup[],
    options: Record<string, unknown>,
    rng: SeededRNG,
  ): SplendorFullState {
    if (players.length < 2 || players.length > 4) {
      throw new Error(`宝石商人仅支持 2 至 4 人游玩，当前人数: ${players.length}`);
    }

    const rawDlcs = Array.isArray(options?.enabledDlcs) ? (options.enabledDlcs as string[]) : [];
    const enabledDlcs = Array.from(new Set(rawDlcs)).filter((id): id is SplendorDlcId =>
      (SPLENDOR_DLC_IDS as readonly string[]).includes(id),
    );
    const hasCities = enabledDlcs.includes('cities');
    const hasOrient = enabledDlcs.includes('orient');
    const hasStrongholds = enabledDlcs.includes('strongholds');

    const sortedPlayers = [...players].sort((a, b) => a.seatIndex - b.seatIndex);
    const toBaseAny = (c: (typeof SPLENDOR_DEVELOPMENT_CARDS)[number]): SplendorCardAny => ({
      ...c,
      deckType: 'BASE',
    });

    const tier1 = rng.shuffle(SPLENDOR_DEVELOPMENT_CARDS.filter((c) => c.tier === 1)).map(toBaseAny);
    const tier2 = rng.shuffle(SPLENDOR_DEVELOPMENT_CARDS.filter((c) => c.tier === 2)).map(toBaseAny);
    const tier3 = rng.shuffle(SPLENDOR_DEVELOPMENT_CARDS.filter((c) => c.tier === 3)).map(toBaseAny);

    const o1: OrientCard[] = hasOrient
      ? rng.shuffle(SPLENDOR_ORIENT_CARDS.filter((c) => c.tier === 1))
      : [];
    const o2: OrientCard[] = hasOrient
      ? rng.shuffle(SPLENDOR_ORIENT_CARDS.filter((c) => c.tier === 2))
      : [];
    const o3: OrientCard[] = hasOrient
      ? rng.shuffle(SPLENDOR_ORIENT_CARDS.filter((c) => c.tier === 3))
      : [];

    const nobles = hasCities
      ? []
      : rng.shuffle(SPLENDOR_NOBLES).slice(0, sortedPlayers.length + 1);

    let cities: SplendorFullState['cities'] = [];
    if (hasCities) {
      const groups = rng.shuffle([1, 2, 3, 4, 5, 6, 7]).slice(0, 3);
      cities = groups.map((group) => {
        const side = rng.nextInt(0, 1) === 0 ? 'A' : 'B';
        return SPLENDOR_CITY_TILES.find((ct) => ct.tileGroup === group && ct.side === side)!;
      });
    }

    const statePlayers: SplendorPlayerState[] = sortedPlayers.map((p, idx) => ({
      id: p.id,
      name: p.name,
      seatIndex: idx,
      tokens: createEmptyTokenBag(),
      purchasedCards: [],
      reservedCards: [],
      nobles: [],
      reservedNobles: [],
      cities: [],
      doubleGoldCards: [],
      tradingPosts: [],
      remainingStrongholds: hasStrongholds ? 3 : 0,
    }));

    return {
      gameId: 'splendor',
      seq: 0,
      rngSeed: rng.getSeed(),
      rngCursor: rng.getCursor(),
      enabledDlcs,
      phase: 'MAIN_ACTION',
      round: 1,
      currentTurnIndex: 0,
      finalRoundTriggered: false,
      bank: createInitialBank(sortedPlayers.length),
      nobles,
      cities,
      tradingPostOwners: createEmptyTradingPostOwners(),
      strongholdsOnMarket: {},
      market: {
        1: {
          visible: tier1.slice(0, 4),
          deck: tier1.slice(4),
          orientVisible: o1.slice(0, 2),
          orientDeck: o1.slice(2),
        },
        2: {
          visible: tier2.slice(0, 4),
          deck: tier2.slice(4),
          orientVisible: o2.slice(0, 2),
          orientDeck: o2.slice(2),
        },
        3: {
          visible: tier3.slice(0, 4),
          deck: tier3.slice(4),
          orientVisible: o3.slice(0, 2),
          orientDeck: o3.slice(2),
        },
      },
      players: statePlayers,
      postActionQueue: [],
      pendingRefills: [],
      bonusPurchaseCardId: null,
      winnerIds: [],
      pendingInteraction: {
        phase: 'MAIN_ACTION',
        expectedActors: [statePlayers[0].id],
        kind: 'TURN_ACTION',
        context: { round: 1 },
      },
    };
  },

  validateCommand(
    state: Readonly<SplendorFullState>,
    actorId: string,
    command: SplendorCommand,
  ): ValidationResult {
    if (state.phase === 'FINISHED') {
      return fail(ErrorCode.RULE_VIOLATION, '对局已结束');
    }
    if (!state.pendingInteraction.expectedActors.includes(actorId)) {
      return fail(ErrorCode.NOT_YOUR_TURN, '当前不是你的行动阶段');
    }
    const player = state.players.find((p) => p.id === actorId);
    if (!player) {
      return fail(ErrorCode.NOT_IN_ROOM, '玩家不存在于当前对局中');
    }

    switch (state.phase) {
      case 'DISCARD_GEMS': {
        if (command.type !== 'DISCARD_GEMS') {
          return fail(ErrorCode.RULE_VIOLATION, '筹码总数超过 10 枚，必须先弃置多余筹码');
        }
        const excess = getTotalTokens(player.tokens) - 10;
        let discardSum = 0;
        for (const color of TOKEN_COLORS) {
          const count = command.tokens[color] ?? 0;
          if (!Number.isInteger(count) || count < 0) {
            return fail(ErrorCode.RULE_VIOLATION, `弃置筹码数量非法: ${color}`);
          }
          if (count > player.tokens[color]) {
            return fail(ErrorCode.RULE_VIOLATION, `你没有足够的 ${color} 筹码可供弃置`);
          }
          discardSum += count;
        }
        if (discardSum !== excess) {
          return fail(
            ErrorCode.RULE_VIOLATION,
            `必须恰好弃置 ${excess} 枚筹码（当前提交 ${discardSum} 枚）`,
          );
        }
        return { valid: true };
      }

      case 'CHOOSE_NOBLE': {
        if (command.type !== 'CHOOSE_NOBLE') {
          return fail(ErrorCode.RULE_VIOLATION, '当前必须从满足条件的贵族中选择一位来访');
        }
        const qualifying = findQualifyingNobles(state, player);
        if (!qualifying.some((n) => n.id === command.nobleId)) {
          return fail(ErrorCode.RULE_VIOLATION, '所选贵族不在可来访列表中');
        }
        return { valid: true };
      }

      case 'CHOOSE_CITY': {
        if (command.type !== 'CHOOSE_CITY') {
          return fail(ErrorCode.RULE_VIOLATION, '当前必须从达标的城市中选择一座占领');
        }
        const qualifying = findQualifyingCities(state, player);
        if (!qualifying.some((c) => c.id === command.cityId)) {
          return fail(ErrorCode.RULE_VIOLATION, '所选城市尚未达标');
        }
        return { valid: true };
      }

      case 'TAKE_BONUS_GEM': {
        if (command.type !== 'TAKE_BONUS_GEM') {
          return fail(ErrorCode.RULE_VIOLATION, '当前必须从贸易站特权中拿取 1 枚奖励宝石');
        }
        const step = state.postActionQueue[0];
        if (step?.kind === 'TAKE_BONUS_GEM' && command.color === step.excludedColor) {
          return fail(ErrorCode.RULE_VIOLATION, '双色配给站额外拿取的宝石必须与刚才拿的 2 枚不同色');
        }
        if (state.bank[command.color] <= 0) {
          return fail(ErrorCode.RULE_VIOLATION, `银行中的 ${command.color} 宝石库存不足`);
        }
        return { valid: true };
      }

      case 'CHOOSE_SATCHEL_COLOR': {
        if (command.type !== 'CHOOSE_SATCHEL_COLOR') {
          return fail(ErrorCode.RULE_VIOLATION, '当前必须为东方百搭袋卡选择配对的永久宝石颜色');
        }
        const bonuses = getPlayerBonuses(player);
        if (bonuses[command.color] <= 0) {
          return fail(ErrorCode.RULE_VIOLATION, '只能配对到你已经拥有至少 1 点永久加成的颜色上');
        }
        return { valid: true };
      }

      case 'RESERVE_NOBLE': {
        if (command.type !== 'RESERVE_NOBLE') {
          return fail(ErrorCode.RULE_VIOLATION, '当前必须从桌面挑选 1 位贵族进行保留');
        }
        if (!state.nobles.some((n) => n.id === command.nobleId)) {
          return fail(ErrorCode.RULE_VIOLATION, '所选贵族不存在于公共区域');
        }
        return { valid: true };
      }

      case 'TAKE_FREE_CARD': {
        if (command.type !== 'TAKE_FREE_CARD') {
          return fail(ErrorCode.RULE_VIOLATION, '当前必须免费拿取 1 张符合等级的桌面明牌');
        }
        const step = state.postActionQueue[0];
        const targetTier = step?.kind === 'TAKE_FREE_CARD' ? step.tier : 1;
        const found = findMarketCard(state, command.cardId);
        if (!found || found.tier !== targetTier) {
          return fail(ErrorCode.RULE_VIOLATION, `只能免费拿取第 ${targetTier} 级的桌面明牌`);
        }
        if (isCardBlockedByOpponentStronghold(state, command.cardId, actorId)) {
          return fail(ErrorCode.RULE_VIOLATION, '该卡牌已被对手要塞占领，无法拿取');
        }
        if (found.card.deckType === 'ORIENT' && found.card.effect === 'SATCHEL') {
          const totalBonuses = GEM_COLORS.reduce((s, c) => s + getPlayerBonuses(player)[c], 0);
          if (totalBonuses <= 0) {
            return fail(ErrorCode.RULE_VIOLATION, '你尚未拥有任何永久宝石加成，无法拿取百搭袋卡');
          }
        }
        return { valid: true };
      }

      case 'STRONGHOLD_ACTION': {
        if (command.type !== 'STRONGHOLD_ACTION') {
          return fail(ErrorCode.RULE_VIOLATION, '当前必须执行要塞放置或拆除操作');
        }
        const actions = computeAvailableActions(state, actorId)!;
        if (command.action === 'SKIP') {
          if (!actions.canSkipStronghold) {
            return fail(ErrorCode.RULE_VIOLATION, '当前仍有合法要塞位置或可拆除目标，必须执行');
          }
          return { valid: true };
        }
        if (!command.cardId) {
          return fail(ErrorCode.RULE_VIOLATION, '必须指定目标市场卡牌 ID');
        }
        if (command.action === 'PLACE') {
          if (!actions.strongholdPlaceableCardIds.includes(command.cardId)) {
            return fail(ErrorCode.RULE_VIOLATION, '无法在此卡牌上放置己方要塞');
          }
        } else if (command.action === 'REMOVE') {
          if (!actions.strongholdRemovableCardIds.includes(command.cardId)) {
            return fail(ErrorCode.RULE_VIOLATION, '目标卡牌上没有对手的要塞可拆除');
          }
        }
        return { valid: true };
      }

      case 'BONUS_PURCHASE': {
        if (command.type === 'SKIP_BONUS_PURCHASE') {
          return { valid: true };
        }
        if (command.type !== 'PURCHASE_CARD' || command.source !== 'MARKET') {
          return fail(ErrorCode.RULE_VIOLATION, '当前仅能执行要塞集齐 3 座的额外购买或跳过');
        }
        if (command.cardId !== state.bonusPurchaseCardId) {
          return fail(ErrorCode.RULE_VIOLATION, '额外奖励购买只能用于刚集齐 3 座要塞的卡牌');
        }
        const found = findMarketCard(state, command.cardId);
        if (!found || !canAffordCard(player, found.card)) {
          return fail(ErrorCode.RULE_VIOLATION, '你的资源不足以购买该奖励卡牌');
        }
        if (command.payment) {
          const check = validateExplicitPayment(
            player,
            found.card,
            command.payment,
            command.useDoubleGoldCount ?? 0,
          );
          if (!check.valid) {
            return fail(ErrorCode.RULE_VIOLATION, check.message ?? '支付筹码方案不合法');
          }
        }
        return { valid: true };
      }

      case 'MAIN_ACTION': {
        switch (command.type) {
          case 'TAKE_DIFFERENT_GEMS': {
            const uniqueColors = new Set(command.colors);
            if (uniqueColors.size !== command.colors.length) {
              return fail(ErrorCode.RULE_VIOLATION, '拿取异色宝石时不能选择重复颜色');
            }
            const availableGemColors = GEM_COLORS.filter((c) => state.bank[c] > 0);
            if (availableGemColors.length === 0) {
              return fail(ErrorCode.RULE_VIOLATION, '公共银行已无任何普通宝石可拿');
            }
            const required = Math.min(3, availableGemColors.length);
            if (command.colors.length !== required) {
              return fail(
                ErrorCode.RULE_VIOLATION,
                `当前银行有 ${availableGemColors.length} 种非空宝石，必须拿取恰好 ${required} 种不同颜色`,
              );
            }
            for (const color of command.colors) {
              if (state.bank[color] <= 0) {
                return fail(ErrorCode.RULE_VIOLATION, `银行中的 ${color} 宝石库存不足`);
              }
            }
            return { valid: true };
          }

          case 'TAKE_SAME_GEMS': {
            if (state.bank[command.color] < 4) {
              return fail(
                ErrorCode.RULE_VIOLATION,
                `拿取 2 枚同色宝石要求银行该颜色至少剩余 4 枚（当前仅剩 ${state.bank[command.color]} 枚）`,
              );
            }
            return { valid: true };
          }

          case 'RESERVE_CARD': {
            if (player.reservedCards.length >= 3) {
              return fail(ErrorCode.RULE_VIOLATION, '每位玩家最多同时保留 3 张发展卡');
            }
            if (command.source.kind === 'MARKET') {
              const found = findMarketCard(state, command.source.cardId);
              if (!found) {
                return fail(ErrorCode.RULE_VIOLATION, '目标市场发展卡不存在或已被取走');
              }
              if (isCardBlockedByOpponentStronghold(state, command.source.cardId, actorId)) {
                return fail(ErrorCode.RULE_VIOLATION, '该卡牌已被对手要塞占领，无法保留');
              }
            } else {
              const deckType = command.source.deckType ?? 'BASE';
              const len =
                deckType === 'BASE'
                  ? state.market[command.source.tier].deck.length
                  : state.market[command.source.tier].orientDeck.length;
              if (len === 0) {
                return fail(
                  ErrorCode.RULE_VIOLATION,
                  `第 ${command.source.tier} 级${deckType === 'ORIENT' ? '东方' : ''}牌堆已空，无法盲保`,
                );
              }
            }
            return { valid: true };
          }

          case 'PURCHASE_CARD': {
            let targetCard: SplendorCardAny;
            if (command.source === 'MARKET') {
              const found = findMarketCard(state, command.cardId);
              if (!found) {
                return fail(ErrorCode.RULE_VIOLATION, '市场上找不到该发展卡');
              }
              if (isCardBlockedByOpponentStronghold(state, command.cardId, actorId)) {
                return fail(ErrorCode.RULE_VIOLATION, '该卡牌已被对手要塞占领，你无法购买');
              }
              targetCard = found.card;
            } else {
              const reserved = player.reservedCards.find((e) => e.card.id === command.cardId);
              if (!reserved) {
                return fail(ErrorCode.RULE_VIOLATION, '你的保留区中找不到该发展卡');
              }
              targetCard = reserved.card;
            }

            if (!canAffordCard(player, targetCard)) {
              return fail(ErrorCode.RULE_VIOLATION, '你的资源不足以购买此发展卡');
            }

            if (
              targetCard.deckType === 'ORIENT' &&
              targetCard.effect === 'DISCARD_BONUSES' &&
              targetCard.discardColor
            ) {
              const sacIds = command.discardBonusCardIds ?? [];
              let sum = 0;
              const seen = new Set<string>();
              for (const sid of sacIds) {
                if (seen.has(sid)) {
                  return fail(ErrorCode.RULE_VIOLATION, '弃置的卡牌 ID 存在重复');
                }
                seen.add(sid);
                const owned = player.purchasedCards.find((c) => c.id === sid);
                if (!owned || owned.bonus !== targetCard.discardColor) {
                  return fail(
                    ErrorCode.RULE_VIOLATION,
                    `只能弃置颜色为 ${targetCard.discardColor} 的已购发展卡`,
                  );
                }
                sum += owned.deckType === 'ORIENT' ? owned.bonusCount : 1;
              }
              if (sum !== (targetCard.discardCount ?? 2)) {
                return fail(
                  ErrorCode.RULE_VIOLATION,
                  `购买此卡需要恰好弃置 ${targetCard.discardCount ?? 2} 点 ${targetCard.discardColor} 永久加成`,
                );
              }
              return { valid: true };
            }

            if (command.payment) {
              const check = validateExplicitPayment(
                player,
                targetCard,
                command.payment,
                command.useDoubleGoldCount ?? 0,
              );
              if (!check.valid) {
                return fail(ErrorCode.RULE_VIOLATION, check.message ?? '支付筹码方案不合法');
              }
            }
            return { valid: true };
          }

          case 'PASS_TURN': {
            const actions = computeAvailableActions(state, actorId);
            if (!actions?.canPass) {
              return fail(ErrorCode.RULE_VIOLATION, '当前仍有可执行动作，不允许空过回合');
            }
            return { valid: true };
          }

          default:
            return fail(ErrorCode.RULE_VIOLATION, '当前阶段不允许执行该指令');
        }
      }
    }
  },

  applyCommand(
    state: Readonly<SplendorFullState>,
    actorId: string,
    command: SplendorCommand,
    _rng: SeededRNG,
  ): ApplyResult<SplendorFullState, SplendorDomainEvent> {
    const next = structuredClone(state) as SplendorFullState;
    next.seq += 1;
    const player = next.players.find((p) => p.id === actorId)!;
    const events: SplendorDomainEvent[] = [];

    if (command.type === 'DISCARD_GEMS') {
      const discarded: Partial<TokenBag> = {};
      for (const color of TOKEN_COLORS) {
        const count = command.tokens[color] ?? 0;
        if (count > 0) {
          player.tokens[color] -= count;
          next.bank[color] += count;
          discarded[color] = count;
        }
      }
      events.push({ type: 'GEMS_DISCARDED', playerId: actorId, tokens: discarded });
      resolveNoblesCitiesTradingAndAdvance(next, player, events);
      return { nextState: next, events };
    }

    if (command.type === 'CHOOSE_NOBLE') {
      const boardIdx = next.nobles.findIndex((n) => n.id === command.nobleId);
      let noble;
      if (boardIdx !== -1) {
        [noble] = next.nobles.splice(boardIdx, 1);
      } else {
        const resIdx = player.reservedNobles.findIndex((n) => n.id === command.nobleId);
        [noble] = player.reservedNobles.splice(resIdx, 1);
      }
      player.nobles.push(noble);
      events.push({
        type: 'NOBLE_VISITED',
        playerId: actorId,
        nobleId: noble.id,
        nobleName: noble.name,
      });
      claimTradingPosts(next, player, events);
      advanceTurnOrFinish(next, player, events);
      return { nextState: next, events };
    }

    if (command.type === 'CHOOSE_CITY') {
      const idx = next.cities.findIndex((c) => c.id === command.cityId);
      const [city] = next.cities.splice(idx, 1);
      player.cities.push(city);
      events.push({
        type: 'CITY_CLAIMED',
        playerId: actorId,
        cityId: city.id,
        cityName: city.name,
      });
      claimTradingPosts(next, player, events);
      advanceTurnOrFinish(next, player, events);
      return { nextState: next, events };
    }

    if (command.type === 'TAKE_BONUS_GEM') {
      next.postActionQueue.shift();
      next.bank[command.color] -= 1;
      player.tokens[command.color] += 1;
      events.push({
        type: 'GEMS_TAKEN',
        playerId: actorId,
        tokens: { [command.color]: 1 },
      });
      runPostActionPipeline(next, player, events);
      return { nextState: next, events };
    }

    if (command.type === 'CHOOSE_SATCHEL_COLOR') {
      const step = next.postActionQueue.shift() as { kind: 'CHOOSE_SATCHEL_COLOR'; cardId: string };
      const card = player.purchasedCards.find((c) => c.id === step.cardId);
      if (card) {
        card.bonus = command.color;
      }
      events.push({
        type: 'SATCHEL_PAIRED',
        playerId: actorId,
        cardId: step.cardId,
        color: command.color,
      });
      runPostActionPipeline(next, player, events);
      return { nextState: next, events };
    }

    if (command.type === 'RESERVE_NOBLE') {
      next.postActionQueue.shift();
      const idx = next.nobles.findIndex((n) => n.id === command.nobleId);
      const [noble] = next.nobles.splice(idx, 1);
      player.reservedNobles.push(noble);
      events.push({
        type: 'NOBLE_RESERVED',
        playerId: actorId,
        nobleId: noble.id,
        nobleName: noble.name,
      });
      runPostActionPipeline(next, player, events);
      return { nextState: next, events };
    }

    if (command.type === 'TAKE_FREE_CARD') {
      next.postActionQueue.shift();
      const found = findMarketCard(next, command.cardId)!;
      clearStrongholdsOnCard(next, command.cardId);
      if (found.deckType === 'BASE') {
        next.market[found.tier].visible.splice(found.index, 1);
      } else {
        next.market[found.tier].orientVisible.splice(found.index, 1);
      }
      next.pendingRefills.push({ tier: found.tier, deckType: found.deckType });
      if (!next.enabledDlcs.includes('strongholds')) {
        flushPendingRefills(next);
      }
      events.push({
        type: 'CARD_PURCHASED',
        playerId: actorId,
        cardId: found.card.id,
        source: 'FREE_CASCADE',
        paid: {},
        pointsEarned: found.card.points,
      });
      applyCardGainEffects(next, player, found.card, false, events);
      runPostActionPipeline(next, player, events);
      return { nextState: next, events };
    }

    if (command.type === 'STRONGHOLD_ACTION') {
      next.postActionQueue.shift();
      let triggeredBonusCardId: string | null = null;
      if (command.action === 'PLACE' && command.cardId) {
        player.remainingStrongholds -= 1;
        const current = next.strongholdsOnMarket[command.cardId];
        const newCount = current ? current.count + 1 : 1;
        next.strongholdsOnMarket[command.cardId] = { ownerId: actorId, count: newCount };
        events.push({
          type: 'STRONGHOLD_PLACED',
          playerId: actorId,
          cardId: command.cardId,
          newCount,
        });
        if (newCount >= 3) {
          const found = findMarketCard(next, command.cardId);
          if (found && canAffordCard(player, found.card)) {
            triggeredBonusCardId = command.cardId;
          }
        }
      } else if (command.action === 'REMOVE' && command.cardId) {
        const sh = next.strongholdsOnMarket[command.cardId]!;
        const owner = next.players.find((p) => p.id === sh.ownerId);
        if (owner) owner.remainingStrongholds += 1;
        sh.count -= 1;
        if (sh.count <= 0) {
          delete next.strongholdsOnMarket[command.cardId];
        }
        events.push({
          type: 'STRONGHOLD_REMOVED',
          playerId: actorId,
          cardId: command.cardId,
          previousOwnerId: sh.ownerId,
        });
      }

      flushPendingRefills(next);

      if (triggeredBonusCardId) {
        next.bonusPurchaseCardId = triggeredBonusCardId;
        next.phase = 'BONUS_PURCHASE';
        next.pendingInteraction = {
          phase: 'BONUS_PURCHASE',
          expectedActors: [actorId],
          kind: 'FORCED_CHOICE',
          context: { cardId: triggeredBonusCardId },
        };
        return { nextState: next, events };
      }

      runPostActionPipeline(next, player, events);
      return { nextState: next, events };
    }

    if (command.type === 'SKIP_BONUS_PURCHASE') {
      next.bonusPurchaseCardId = null;
      runPostActionPipeline(next, player, events);
      return { nextState: next, events };
    }

    if (command.type === 'TAKE_DIFFERENT_GEMS') {
      const taken: Partial<TokenBag> = {};
      for (const color of command.colors) {
        next.bank[color] -= 1;
        player.tokens[color] += 1;
        taken[color] = 1;
      }
      events.push({ type: 'GEMS_TAKEN', playerId: actorId, tokens: taken });
      runPostActionPipeline(next, player, events);
      return { nextState: next, events };
    }

    if (command.type === 'TAKE_SAME_GEMS') {
      next.bank[command.color] -= 2;
      player.tokens[command.color] += 2;
      events.push({
        type: 'GEMS_TAKEN',
        playerId: actorId,
        tokens: { [command.color]: 2 },
      });
      if (
        player.tradingPosts.includes('tp_bonus_gem_on_same') &&
        GEM_COLORS.some((c) => next.bank[c] > 0 && c !== command.color)
      ) {
        next.postActionQueue.push({
          kind: 'TAKE_BONUS_GEM',
          reason: 'SAME_EXTRA',
          excludedColor: command.color,
        });
      }
      runPostActionPipeline(next, player, events);
      return { nextState: next, events };
    }

    if (command.type === 'RESERVE_CARD') {
      let reservedCard: SplendorCardAny;
      let isBlind = false;
      let deckType: 'BASE' | 'ORIENT' = 'BASE';

      if (command.source.kind === 'MARKET') {
        const found = findMarketCard(next, command.source.cardId)!;
        clearStrongholdsOnCard(next, command.source.cardId);
        deckType = found.deckType;
        const tierState = next.market[found.tier];
        if (deckType === 'BASE') {
          [reservedCard] = tierState.visible.splice(found.index, 1);
          const rep = tierState.deck.shift();
          if (rep) tierState.visible.push(rep);
        } else {
          const [oc] = tierState.orientVisible.splice(found.index, 1);
          reservedCard = { ...oc, deckType: 'ORIENT' };
          const rep = tierState.orientDeck.shift();
          if (rep) tierState.orientVisible.push(rep);
        }
      } else {
        isBlind = true;
        deckType = command.source.deckType ?? 'BASE';
        const tierState = next.market[command.source.tier];
        if (deckType === 'BASE') {
          reservedCard = tierState.deck.shift()!;
        } else {
          const oc = tierState.orientDeck.shift()!;
          reservedCard = { ...oc, deckType: 'ORIENT' };
        }
      }

      player.reservedCards.push({ card: reservedCard, deckType, isBlind });
      let receivedGold = false;
      if (next.bank.gold > 0) {
        next.bank.gold -= 1;
        player.tokens.gold += 1;
        receivedGold = true;
      }
      events.push({
        type: 'CARD_RESERVED',
        playerId: actorId,
        tier: reservedCard.tier,
        deckType,
        isBlind,
        cardId: isBlind ? null : reservedCard.id,
        receivedGold,
      });
      runPostActionPipeline(next, player, events);
      return { nextState: next, events };
    }

    if (command.type === 'PURCHASE_CARD') {
      const isBonusStrongholdPurchase = next.phase === 'BONUS_PURCHASE';
      if (isBonusStrongholdPurchase) {
        next.bonusPurchaseCardId = null;
      }

      let card: SplendorCardAny;
      if (command.source === 'MARKET') {
        const found = findMarketCard(next, command.cardId)!;
        clearStrongholdsOnCard(next, command.cardId);
        if (found.deckType === 'BASE') {
          next.market[found.tier].visible.splice(found.index, 1);
        } else {
          next.market[found.tier].orientVisible.splice(found.index, 1);
        }
        next.pendingRefills.push({ tier: found.tier, deckType: found.deckType });
        if (!next.enabledDlcs.includes('strongholds')) {
          flushPendingRefills(next);
        }
        card = found.card;
      } else {
        const idx = player.reservedCards.findIndex((e) => e.card.id === command.cardId);
        const [entry] = player.reservedCards.splice(idx, 1);
        card = entry.card;
      }

      let paid: Partial<TokenBag> = {};
      let useDoubleGoldCount = 0;

      if (card.deckType === 'ORIENT' && card.effect === 'DISCARD_BONUSES') {
        paid = {};
      } else if (command.payment) {
        useDoubleGoldCount = command.useDoubleGoldCount ?? 0;
        paid = validateExplicitPayment(player, card, command.payment, useDoubleGoldCount).normalized!;
      } else {
        const def = computeDefaultPayment(player, card)!;
        paid = def.tokens;
        useDoubleGoldCount = def.useDoubleGoldCount;
      }

      executeCardPurchase(
        next,
        player,
        card,
        isBonusStrongholdPurchase ? 'STRONGHOLD_BONUS' : command.source,
        paid,
        useDoubleGoldCount,
        command.discardBonusCardIds ?? [],
        events,
      );

      if (isBonusStrongholdPurchase) {
        // Bonus stronghold purchase refills immediately and proceeds without triggering another stronghold action
        flushPendingRefills(next);
        // Remove any auto-pushed STRONGHOLD_ACTION from bonus purchase? Already passed isPrimaryPurchase = false if STRONGHOLD_BONUS!
      }

      runPostActionPipeline(next, player, events);
      return { nextState: next, events };
    }

    // PASS_TURN
    events.push({ type: 'TURN_PASSED', playerId: actorId });
    advanceTurnOrFinish(next, player, events);
    return { nextState: next, events };
  },

  projectViewForPlayer(state: Readonly<SplendorFullState>, playerId: string): SplendorPlayerView {
    return projectView(state, playerId);
  },

  projectViewForSpectator(state: Readonly<SplendorFullState>): SplendorPlayerView {
    return projectView(state, null);
  },

  extractMatchResult(state: Readonly<SplendorFullState>): MatchSummary | null {
    if (state.phase !== 'FINISHED') {
      return null;
    }

    const hasCities = state.enabledDlcs.includes('cities');
    const sorted = [...state.players].sort((a, b) => {
      if (hasCities) {
        const aCity = a.cities.length > 0 ? 1 : 0;
        const bCity = b.cities.length > 0 ? 1 : 0;
        if (bCity !== aCity) return bCity - aCity;
      }
      const diffPts = getPlayerPoints(b) - getPlayerPoints(a);
      if (diffPts !== 0) return diffPts;
      return a.purchasedCards.length - b.purchasedCards.length;
    });

    const rankings = sorted.map((p, index) => {
      const rank =
        sorted.findIndex(
          (x) =>
            (!hasCities || (x.cities.length > 0) === (p.cities.length > 0)) &&
            getPlayerPoints(x) === getPlayerPoints(p) &&
            x.purchasedCards.length === p.purchasedCards.length,
        ) + 1;
      return {
        playerId: p.id,
        nickname: p.name,
        rank: index >= 0 ? rank : 1,
        score: getPlayerPoints(p),
        breakdown: {
          points: getPlayerPoints(p),
          purchasedCards: p.purchasedCards.length,
          nobles: p.nobles.length,
          cities: p.cities.length,
          tradingPosts: p.tradingPosts.length,
        },
      };
    });

    return {
      gameId: 'splendor',
      winnerIds: [...state.winnerIds],
      rankings,
      totalTurnsOrDays: state.round,
    };
  },
};
