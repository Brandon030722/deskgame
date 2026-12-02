import {
  CATAN_BUILD_COSTS,
  CATAN_DEV_DECK_COMPOSITION,
  CATAN_DLCS,
  CATAN_NUMBER_TOKENS,
  CATAN_PIECE_LIMITS,
  CATAN_PLAYER_COLORS,
  CATAN_RESOURCE_LABELS,
  CATAN_RESOURCES,
  CATAN_STANDARD_HARBORS,
  CATAN_STANDARD_TERRAINS,
  CATAN_TOPOLOGY,
  emptyResourceBundle,
  ErrorCode,
  TERRAIN_TO_RESOURCE,
  totalResources,
  CatanCommandSchema,
  type CatanAvailableActions,
  type CatanCommand,
  type CatanDlcId,
  type CatanDomainEvent,
  type CatanHarborState,
  type CatanHarborType,
  type CatanHexState,
  type CatanPlayerView,
  type CatanResource,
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
import type { CatanFullState, CatanPlayerState } from './state.js';

const VICTORY_TARGET_VP = 10;

function cloneState(state: CatanFullState): CatanFullState {
  return structuredClone(state);
}

function getPlayer(state: CatanFullState, playerId: string): CatanPlayerState | undefined {
  return state.players.find((p) => p.id === playerId);
}

function getSetupOrder(playerIds: string[]): string[] {
  return [...playerIds, ...[...playerIds].reverse()];
}

function countBuildings(
  state: CatanFullState,
  playerId: string,
): { settlements: number; cities: number } {
  let settlements = 0;
  let cities = 0;
  for (const b of Object.values(state.buildings)) {
    if (b.ownerId !== playerId) continue;
    if (b.kind === 'settlement') settlements += 1;
    else cities += 1;
  }
  return { settlements, cities };
}

function countRoads(state: CatanFullState, playerId: string): number {
  let count = 0;
  for (const ownerId of Object.values(state.roads)) {
    if (ownerId === playerId) count += 1;
  }
  return count;
}

function getPlayerHarbors(state: CatanFullState, playerId: string): CatanHarborType[] {
  const found = new Set<CatanHarborType>();
  for (const h of state.harbors) {
    for (const vId of h.vertexIds) {
      if (state.buildings[vId]?.ownerId === playerId) {
        found.add(h.type);
      }
    }
  }
  return [...found];
}

function computeHarborPoints(state: CatanFullState, playerId: string): number {
  const harborVertices = new Set<string>();
  for (const h of state.harbors) {
    harborVertices.add(h.vertexIds[0]);
    harborVertices.add(h.vertexIds[1]);
  }
  let pts = 0;
  for (const vId of harborVertices) {
    const b = state.buildings[vId];
    if (b && b.ownerId === playerId) {
      pts += b.kind === 'city' ? 2 : 1;
    }
  }
  return pts;
}

export function computeLongestRoadLength(state: CatanFullState, playerId: string): number {
  const playerEdges = Object.entries(state.roads)
    .filter(([, owner]) => owner === playerId)
    .map(([edgeId]) => edgeId);

  if (playerEdges.length === 0) return 0;

  const adj = new Map<string, Array<{ edgeId: string; toVertex: string }>>();
  for (const edgeId of playerEdges) {
    const topo = CATAN_TOPOLOGY.edgeById[edgeId];
    if (!topo) continue;
    const list1 = adj.get(topo.v1) ?? [];
    list1.push({ edgeId, toVertex: topo.v2 });
    adj.set(topo.v1, list1);
    const list2 = adj.get(topo.v2) ?? [];
    list2.push({ edgeId, toVertex: topo.v1 });
    adj.set(topo.v2, list2);
  }

  let best = 0;
  const visited = new Set<string>();

  const dfs = (vertexId: string, length: number, isStart: boolean): void => {
    if (length > best) best = length;
    // Official rule: opponent building on an intermediate vertex breaks road continuity
    if (!isStart) {
      const building = state.buildings[vertexId];
      if (building && building.ownerId !== playerId) return;
    }
    const nextEdges = adj.get(vertexId);
    if (!nextEdges) return;
    for (const { edgeId, toVertex } of nextEdges) {
      if (visited.has(edgeId)) continue;
      visited.add(edgeId);
      dfs(toVertex, length + 1, false);
      visited.delete(edgeId);
    }
  };

  for (const startVertex of adj.keys()) {
    dfs(startVertex, 0, true);
  }
  return best;
}

function updateSpecialAwards(state: CatanFullState): void {
  // 1. Longest Road (min 5)
  const roadLengths = new Map<string, number>();
  for (const p of state.players) {
    roadLengths.set(p.id, computeLongestRoadLength(state, p.id));
  }
  let currentRoadOwner = state.longestRoadOwnerId;
  if (currentRoadOwner && (roadLengths.get(currentRoadOwner) ?? 0) < 5) {
    currentRoadOwner = null;
  }
  let maxLen = 0;
  for (const len of roadLengths.values()) {
    if (len > maxLen) maxLen = len;
  }
  if (maxLen >= 5) {
    const leaders = state.players.filter((p) => (roadLengths.get(p.id) ?? 0) === maxLen);
    if (currentRoadOwner) {
      const ownerLen = roadLengths.get(currentRoadOwner) ?? 0;
      if (maxLen > ownerLen) {
        currentRoadOwner = leaders.length === 1 ? leaders[0].id : null;
      }
    } else if (leaders.length === 1) {
      currentRoadOwner = leaders[0].id;
    }
  } else {
    currentRoadOwner = null;
  }
  state.longestRoadOwnerId = currentRoadOwner;

  // 2. Largest Army (min 3 played knights)
  let currentArmyOwner = state.largestArmyOwnerId;
  const currentArmyCount = currentArmyOwner
    ? (getPlayer(state, currentArmyOwner)?.playedKnights ?? 0)
    : 0;
  for (const p of state.players) {
    if (p.playedKnights >= 3 && p.playedKnights > currentArmyCount) {
      if (!currentArmyOwner || p.playedKnights > (getPlayer(state, currentArmyOwner)?.playedKnights ?? 0)) {
        currentArmyOwner = p.id;
      }
    }
  }
  state.largestArmyOwnerId = currentArmyOwner;

  // 3. Harbormaster DLC (min 3 harbor points)
  if (state.enabledDlcs.includes('harbormaster')) {
    const hPts = new Map<string, number>();
    for (const p of state.players) {
      hPts.set(p.id, computeHarborPoints(state, p.id));
    }
    let owner = state.harbormasterOwnerId;
    const ownerPts = owner ? (hPts.get(owner) ?? 0) : 0;
    let maxPts = 0;
    for (const pts of hPts.values()) {
      if (pts > maxPts) maxPts = pts;
    }
    if (maxPts >= 3 && maxPts > ownerPts) {
      const leaders = state.players.filter((p) => (hPts.get(p.id) ?? 0) === maxPts);
      if (leaders.length === 1) {
        owner = leaders[0].id;
      }
    }
    state.harbormasterOwnerId = owner;
  } else {
    state.harbormasterOwnerId = null;
  }
}

function computePublicVP(state: CatanFullState, playerId: string): number {
  const { settlements, cities } = countBuildings(state, playerId);
  let vp = settlements + cities * 2;
  if (state.longestRoadOwnerId === playerId) vp += 2;
  if (state.largestArmyOwnerId === playerId) vp += 2;
  if (state.harbormasterOwnerId === playerId) vp += 2;
  return vp;
}

function computeTotalVP(state: CatanFullState, playerId: string): number {
  const p = getPlayer(state, playerId);
  if (!p) return 0;
  const hiddenVp = p.devCards.filter((c) => c.kind === 'victory_point').length;
  return computePublicVP(state, playerId) + hiddenVp;
}

function hasResources(
  hand: Record<CatanResource, number>,
  cost: Partial<Record<CatanResource, number>>,
): boolean {
  for (const r of CATAN_RESOURCES) {
    if ((hand[r] ?? 0) < (cost[r] ?? 0)) return false;
  }
  return true;
}

function deductResources(
  hand: Record<CatanResource, number>,
  cost: Partial<Record<CatanResource, number>>,
): void {
  for (const r of CATAN_RESOURCES) {
    hand[r] -= cost[r] ?? 0;
  }
}

function addResources(
  hand: Record<CatanResource, number>,
  gain: Partial<Record<CatanResource, number>>,
): void {
  for (const r of CATAN_RESOURCES) {
    hand[r] += gain[r] ?? 0;
  }
}

function getBankTradeRates(
  state: CatanFullState,
  playerId: string,
): Record<CatanResource, number> {
  const harbors = getPlayerHarbors(state, playerId);
  const hasGeneric = harbors.includes('generic');
  const rates: Record<CatanResource, number> = {
    wood: 4,
    brick: 4,
    sheep: 4,
    wheat: 4,
    ore: 4,
  };
  for (const r of CATAN_RESOURCES) {
    if (harbors.includes(r)) rates[r] = 2;
    else if (hasGeneric) rates[r] = 3;
  }
  return rates;
}

function respectsDistanceRule(state: CatanFullState, vertexId: string): boolean {
  if (state.buildings[vertexId]) return false;
  const topo = CATAN_TOPOLOGY.vertexById[vertexId];
  if (!topo) return false;
  return topo.adjacentVertexIds.every((adj) => !state.buildings[adj]);
}

function getValidSetupSettlementVertices(state: CatanFullState): string[] {
  return CATAN_TOPOLOGY.vertices
    .filter((v) => respectsDistanceRule(state, v.id))
    .map((v) => v.id);
}

function getValidSetupRoadEdges(state: CatanFullState): string[] {
  const vId = state.lastSetupSettlementVertexId;
  if (!vId) return [];
  const topo = CATAN_TOPOLOGY.vertexById[vId];
  if (!topo) return [];
  return topo.adjacentEdgeIds.filter((eId) => !state.roads[eId]);
}

function getValidRoadEdges(state: CatanFullState, playerId: string): string[] {
  if (countRoads(state, playerId) >= CATAN_PIECE_LIMITS.roads) return [];
  const valid: string[] = [];
  for (const edge of CATAN_TOPOLOGY.edges) {
    if (state.roads[edge.id]) continue;
    const connectedAtEndpoint = [edge.v1, edge.v2].some((vId) => {
      const building = state.buildings[vId];
      if (building) return building.ownerId === playerId;
      const vTopo = CATAN_TOPOLOGY.vertexById[vId];
      return vTopo.adjacentEdgeIds.some((adjEdge) => state.roads[adjEdge] === playerId);
    });
    if (connectedAtEndpoint) valid.push(edge.id);
  }
  return valid;
}

function getValidBuildSettlementVertices(state: CatanFullState, playerId: string): string[] {
  if (countBuildings(state, playerId).settlements >= CATAN_PIECE_LIMITS.settlements) return [];
  const valid: string[] = [];
  for (const v of CATAN_TOPOLOGY.vertices) {
    if (!respectsDistanceRule(state, v.id)) continue;
    const connectedRoad = v.adjacentEdgeIds.some((eId) => state.roads[eId] === playerId);
    if (connectedRoad) valid.push(v.id);
  }
  return valid;
}

function getValidUpgradeCityVertices(state: CatanFullState, playerId: string): string[] {
  if (countBuildings(state, playerId).cities >= CATAN_PIECE_LIMITS.cities) return [];
  return Object.entries(state.buildings)
    .filter(([, b]) => b.ownerId === playerId && b.kind === 'settlement')
    .map(([vId]) => vId);
}

function getValidRobberHexIds(state: CatanFullState, actorId: string): string[] {
  const allOthers = state.hexes
    .filter((h) => h.id !== state.robberHexId)
    .map((h) => h.id);

  if (!state.enabledDlcs.includes('friendly_robber')) {
    return allOthers;
  }

  const protectedIds = new Set(
    state.players
      .filter((p) => p.id !== actorId && computePublicVP(state, p.id) <= 2)
      .map((p) => p.id),
  );

  if (protectedIds.size === 0) return allOthers;

  const friendlyHexes = allOthers.filter((hexId) => {
    const topo = CATAN_TOPOLOGY.hexById[hexId];
    return topo.vertexIds.every((vId) => {
      const b = state.buildings[vId];
      return !b || !protectedIds.has(b.ownerId);
    });
  });

  return friendlyHexes.length > 0 ? friendlyHexes : allOthers;
}

function getStealTargetsForHex(
  state: CatanFullState,
  hexId: string,
  actorId: string,
): string[] {
  const topo = CATAN_TOPOLOGY.hexById[hexId];
  if (!topo) return [];
  const ids = new Set<string>();
  for (const vId of topo.vertexIds) {
    const b = state.buildings[vId];
    if (!b || b.ownerId === actorId) continue;
    const target = getPlayer(state, b.ownerId);
    if (target && totalResources(target.resources) > 0) {
      ids.add(b.ownerId);
    }
  }
  return [...ids];
}

function checkVictory(state: CatanFullState, events: CatanDomainEvent[]): boolean {
  updateSpecialAwards(state);
  const activeId = state.currentTurnPlayerId;
  if (computeTotalVP(state, activeId) >= VICTORY_TARGET_VP) {
    state.phase = 'FINISHED';
    state.winnerIds = [activeId];
    state.activeTrade = null;
    const winner = getPlayer(state, activeId);
    state.lastActionNote = `${winner?.name ?? activeId} 率先达到 ${VICTORY_TARGET_VP} 胜利点，称霸卡坦岛！`;
    events.push({ type: 'GAME_FINISHED', winnerIds: [activeId] });
    return true;
  }
  return false;
}

function buildPendingInteraction(state: CatanFullState): PendingInteraction {
  if (state.phase === 'FINISHED') {
    return { phase: 'FINISHED', expectedActors: [], kind: 'TURN_ACTION', context: {} };
  }
  if (state.phase === 'DISCARD_SEVEN') {
    return {
      phase: 'DISCARD_SEVEN',
      expectedActors: [...state.pendingDiscardPlayerIds],
      kind: 'FORCED_CHOICE',
      context: {},
    };
  }
  if (state.phase === 'TRADE_OFFER' && state.activeTrade) {
    const trade = state.activeTrade;
    const responders = state.players
      .filter((p) => p.id !== trade.proposerId && !trade.declinedBy.includes(p.id))
      .map((p) => p.id);
    return {
      phase: 'TRADE_OFFER',
      expectedActors: [trade.proposerId, ...responders],
      kind: 'DIRECT_RESPONSE',
      context: {},
    };
  }
  return {
    phase: state.phase,
    expectedActors: [state.currentTurnPlayerId],
    kind: 'TURN_ACTION',
    context: {},
  };
}

function computeAvailableActions(
  state: CatanFullState,
  playerId: string,
): CatanAvailableActions | null {
  if (state.phase === 'FINISHED') return null;
  const player = getPlayer(state, playerId);
  if (!player) return null;

  const isTurn = state.currentTurnPlayerId === playerId;
  const rates = getBankTradeRates(state, playerId);

  let canRollDice = false;
  let canEndTurn = false;
  let validSetupSettlementVertices: string[] = [];
  let validSetupRoadEdges: string[] = [];
  let mustDiscardCount = 0;
  let validRobberHexIds: string[] = [];
  const robberStealTargetsByHex: Record<string, string[]> = {};
  let validBuildRoadEdges: string[] = [];
  let validBuildSettlementVertices: string[] = [];
  let validUpgradeCityVertices: string[] = [];
  let validFreeRoadEdges: string[] = [];
  let canBuyDevCard = false;
  let playableDevCardIds: string[] = [];
  let canTradeBankGive: CatanResource[] = [];
  let canProposeTrade = false;
  let canRespondTrade = false;
  let canAcceptTrade = false;
  let canCancelTrade = false;
  let canSpendWelfare = false;

  if (state.phase === 'SETUP_SETTLEMENT' && isTurn) {
    validSetupSettlementVertices = getValidSetupSettlementVertices(state);
  } else if (state.phase === 'SETUP_ROAD' && isTurn) {
    validSetupRoadEdges = getValidSetupRoadEdges(state);
  } else if (state.phase === 'DISCARD_SEVEN') {
    if (state.pendingDiscardPlayerIds.includes(playerId)) {
      mustDiscardCount = Math.floor(totalResources(player.resources) / 2);
    }
  } else if (state.phase === 'MOVE_ROBBER' && isTurn) {
    validRobberHexIds = getValidRobberHexIds(state, playerId);
    for (const hId of validRobberHexIds) {
      robberStealTargetsByHex[hId] = getStealTargetsForHex(state, hId, playerId);
    }
  } else if (state.phase === 'ROLL_OR_DEV' && isTurn) {
    canRollDice = true;
    if (!state.devCardPlayedThisTurn) {
      playableDevCardIds = player.devCards
        .filter((c) => !c.played && c.kind === 'knight' && c.boughtOnTurn < state.turnCount)
        .map((c) => c.id);
    }
  } else if (state.phase === 'ROAD_BUILDING' && isTurn) {
    validFreeRoadEdges = getValidRoadEdges(state, playerId);
  } else if (state.phase === 'TRADE_OFFER' && state.activeTrade) {
    if (state.activeTrade.proposerId === playerId) {
      canCancelTrade = true;
    } else if (!state.activeTrade.declinedBy.includes(playerId)) {
      canRespondTrade = true;
      canAcceptTrade = hasResources(player.resources, state.activeTrade.want);
    }
  } else if (state.phase === 'MAIN_ACTION' && isTurn) {
    canEndTurn = true;
    if (hasResources(player.resources, CATAN_BUILD_COSTS.road)) {
      validBuildRoadEdges = getValidRoadEdges(state, playerId);
    }
    if (hasResources(player.resources, CATAN_BUILD_COSTS.settlement)) {
      validBuildSettlementVertices = getValidBuildSettlementVertices(state, playerId);
    }
    if (hasResources(player.resources, CATAN_BUILD_COSTS.city)) {
      validUpgradeCityVertices = getValidUpgradeCityVertices(state, playerId);
    }
    canBuyDevCard =
      state.devDeck.length > 0 && hasResources(player.resources, CATAN_BUILD_COSTS.dev_card);
    if (!state.devCardPlayedThisTurn) {
      playableDevCardIds = player.devCards
        .filter(
          (c) =>
            !c.played &&
            c.kind !== 'victory_point' &&
            c.boughtOnTurn < state.turnCount,
        )
        .map((c) => c.id);
    }
    canTradeBankGive = CATAN_RESOURCES.filter((r) => player.resources[r] >= rates[r]);
    canProposeTrade = totalResources(player.resources) > 0;
    canSpendWelfare = state.enabledDlcs.includes('welfare') && player.welfareCoins >= 2;
  }

  const hasAny =
    canRollDice ||
    canEndTurn ||
    validSetupSettlementVertices.length > 0 ||
    validSetupRoadEdges.length > 0 ||
    mustDiscardCount > 0 ||
    validRobberHexIds.length > 0 ||
    validBuildRoadEdges.length > 0 ||
    validBuildSettlementVertices.length > 0 ||
    validUpgradeCityVertices.length > 0 ||
    validFreeRoadEdges.length > 0 ||
    canBuyDevCard ||
    playableDevCardIds.length > 0 ||
    canTradeBankGive.length > 0 ||
    canProposeTrade ||
    canRespondTrade ||
    canCancelTrade ||
    canSpendWelfare;

  if (!hasAny) return null;

  return {
    canRollDice,
    canEndTurn,
    validSetupSettlementVertices,
    validSetupRoadEdges,
    mustDiscardCount,
    validRobberHexIds,
    robberStealTargetsByHex,
    validBuildRoadEdges,
    validBuildSettlementVertices,
    validUpgradeCityVertices,
    validFreeRoadEdges,
    canBuyDevCard,
    playableDevCardIds,
    bankTradeRates: rates,
    canTradeBankGive,
    canProposeTrade,
    canRespondTrade,
    canAcceptTrade,
    canCancelTrade,
    canSpendWelfare,
  };
}

function generateFairBoard(rng: SeededRNG): {
  hexes: CatanHexState[];
  harbors: CatanHarborState[];
  desertHexId: string;
} {
  const terrains = rng.shuffle(CATAN_STANDARD_TERRAINS);
  const nonDesertIndices = terrains
    .map((t, idx) => (t === 'desert' ? -1 : idx))
    .filter((idx) => idx >= 0);

  let chosenTokens = rng.shuffle(CATAN_NUMBER_TOKENS);
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const candidate = rng.shuffle(CATAN_NUMBER_TOKENS);
    const tokenByHexId = new Map<string, number>();
    nonDesertIndices.forEach((hexIdx, pos) => {
      tokenByHexId.set(CATAN_TOPOLOGY.hexes[hexIdx].id, candidate[pos]);
    });
    let redAdjacent = false;
    for (const hex of CATAN_TOPOLOGY.hexes) {
      const t = tokenByHexId.get(hex.id);
      if (t !== 6 && t !== 8) continue;
      for (const adjId of hex.adjacentHexIds) {
        const adjT = tokenByHexId.get(adjId);
        if (adjT === 6 || adjT === 8) {
          redAdjacent = true;
          break;
        }
      }
      if (redAdjacent) break;
    }
    if (!redAdjacent) {
      chosenTokens = candidate;
      break;
    }
  }

  let tokenCursor = 0;
  let desertHexId = 'h0';
  const hexes: CatanHexState[] = CATAN_TOPOLOGY.hexes.map((topo, idx) => {
    const terrain = terrains[idx];
    if (terrain === 'desert') {
      desertHexId = topo.id;
      return { id: topo.id, terrain, numberToken: null };
    }
    const numberToken = chosenTokens[tokenCursor];
    tokenCursor += 1;
    return { id: topo.id, terrain, numberToken };
  });

  const shuffledHarbors = rng.shuffle(CATAN_STANDARD_HARBORS);
  const harbors: CatanHarborState[] = CATAN_TOPOLOGY.harborSlots.map((slot, idx) => ({
    slotIndex: slot.slotIndex,
    edgeId: slot.edgeId,
    vertexIds: slot.vertexIds,
    type: shuffledHarbors[idx],
  }));

  return { hexes, harbors, desertHexId };
}

function projectPlayers(
  state: CatanFullState,
  viewerPlayerId: string | null,
): CatanPlayerView['players'] {
  const isFinished = state.phase === 'FINISHED';
  return state.players.map((p) => {
    const revealPrivate = isFinished || viewerPlayerId === p.id;
    const { settlements, cities } = countBuildings(state, p.id);
    return {
      playerId: p.id,
      name: p.name,
      seatIndex: p.seatIndex,
      color: p.color,
      publicVictoryPoints: computePublicVP(state, p.id),
      totalVictoryPoints: revealPrivate ? computeTotalVP(state, p.id) : null,
      resourceCount: totalResources(p.resources),
      resources: revealPrivate ? { ...p.resources } : null,
      devCardCount: p.devCards.filter((c) => !c.played).length,
      devCards: revealPrivate ? p.devCards.map((c) => ({ ...c })) : null,
      playedKnights: p.playedKnights,
      longestRoadLength: computeLongestRoadLength(state, p.id),
      harborPoints: computeHarborPoints(state, p.id),
      welfareCoins: p.welfareCoins,
      settlementsBuilt: settlements,
      citiesBuilt: cities,
      roadsBuilt: countRoads(state, p.id),
      harbors: getPlayerHarbors(state, p.id),
      hasLongestRoad: state.longestRoadOwnerId === p.id,
      hasLargestArmy: state.largestArmyOwnerId === p.id,
      hasHarbormaster: state.harbormasterOwnerId === p.id,
    };
  });
}

export const catanModule: IGameModule<
  CatanFullState,
  CatanCommand,
  CatanPlayerView,
  CatanDomainEvent
> = {
  metadata: {
    gameId: 'catan',
    name: '卡坦岛 (Catan)',
    minPlayers: 3,
    maxPlayers: 4,
    estimatedMinutes: 35,
    description:
      '全球桌游启蒙神作（3–4人）：19 格随机六边形资源岛、掷骰丰收、修路建村升城、港口与玩家自由贸易、发展卡与强盗博弈，率先达成 10 胜利点称霸卡坦岛！',
    availableDlcs: [...CATAN_DLCS],
  },

  commandSchema: CatanCommandSchema,

  setupGame(
    players: GamePlayerSetup[],
    options: Record<string, unknown>,
    rng: SeededRNG,
  ): CatanFullState {
    const rawDlcs = Array.isArray(options.enabledDlcs) ? options.enabledDlcs : [];
    const validDlcIds = new Set<string>(CATAN_DLCS.map((d) => d.dlcId));
    const enabledDlcs = rawDlcs.filter(
      (d): d is CatanDlcId => typeof d === 'string' && validDlcIds.has(d),
    );

    const { hexes, harbors, desertHexId } = generateFairBoard(rng);
    const devDeck = rng.shuffle(CATAN_DEV_DECK_COMPOSITION);

    const playerStates: CatanPlayerState[] = players.map((p, idx) => ({
      id: p.id,
      name: p.name,
      seatIndex: p.seatIndex,
      color: CATAN_PLAYER_COLORS[idx % CATAN_PLAYER_COLORS.length],
      resources: emptyResourceBundle(),
      devCards: [],
      playedKnights: 0,
      welfareCoins: 0,
    }));

    const state: CatanFullState = {
      gameId: 'catan',
      seq: 0,
      rngSeed: rng.getSeed(),
      rngCursor: rng.getCursor(),
      enabledDlcs,
      phase: 'SETUP_SETTLEMENT',
      turnCount: 0,
      setupStepIndex: 0,
      lastSetupSettlementVertexId: null,
      currentTurnPlayerId: playerStates[0].id,
      lastDice: null,
      robberHexId: desertHexId,
      robberReturnPhase: 'MAIN_ACTION',
      devCardPlayedThisTurn: false,
      freeRoadsRemaining: 0,
      devDeck,
      nextDevCardSeq: 1,
      longestRoadOwnerId: null,
      largestArmyOwnerId: null,
      harbormasterOwnerId: null,
      activeTrade: null,
      pendingDiscardPlayerIds: [],
      lastActionNote: `卡坦岛开荒启程！请 ${playerStates[0].name} 放置第 1 座免费村庄`,
      hexes,
      harbors,
      buildings: {},
      roads: {},
      players: playerStates,
      winnerIds: [],
      pendingInteraction: {
        phase: 'SETUP_SETTLEMENT',
        expectedActors: [playerStates[0].id],
        kind: 'TURN_ACTION',
        context: {},
      },
    };
    state.pendingInteraction = buildPendingInteraction(state);
    return state;
  },

  validateCommand(
    state: CatanFullState,
    actorId: string,
    command: CatanCommand,
  ): ValidationResult {
    if (state.phase === 'FINISHED') {
      return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '本局卡坦岛已结束' };
    }
    const actor = getPlayer(state, actorId);
    if (!actor) {
      return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '你不在当前牌局中' };
    }

    if (command.type === 'DISCARD_RESOURCES') {
      if (state.phase !== 'DISCARD_SEVEN' || !state.pendingDiscardPlayerIds.includes(actorId)) {
        return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '当前无需弃置资源' };
      }
      const required = Math.floor(totalResources(actor.resources) / 2);
      const givenTotal = totalResources(command.resources);
      if (givenTotal !== required) {
        return {
          valid: false,
          errorCode: ErrorCode.RULE_VIOLATION,
          errorMessage: `掷出 7 点手牌超限，必须恰好弃置 ${required} 张资源`,
        };
      }
      if (!hasResources(actor.resources, command.resources)) {
        return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '弃置的资源数量超过你持有量' };
      }
      return { valid: true };
    }

    if (command.type === 'RESPOND_TRADE') {
      if (state.phase !== 'TRADE_OFFER' || !state.activeTrade) {
        return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '当前没有进行中的玩家交易报价' };
      }
      if (state.activeTrade.proposerId === actorId) {
        return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '不能回应自己发起的交易' };
      }
      if (state.activeTrade.declinedBy.includes(actorId)) {
        return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '你已拒绝过该笔交易' };
      }
      if (command.accept && !hasResources(actor.resources, state.activeTrade.want)) {
        return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '你的资源不足以接受该交易' };
      }
      return { valid: true };
    }

    if (command.type === 'CANCEL_TRADE') {
      if (state.phase !== 'TRADE_OFFER' || !state.activeTrade || state.activeTrade.proposerId !== actorId) {
        return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '只有报价发起人可以撤回交易' };
      }
      return { valid: true };
    }

    if (state.currentTurnPlayerId !== actorId) {
      return { valid: false, errorCode: ErrorCode.NOT_YOUR_TURN, errorMessage: '尚未轮到你的回合' };
    }

    switch (command.type) {
      case 'PLACE_SETUP_SETTLEMENT': {
        if (state.phase !== 'SETUP_SETTLEMENT') {
          return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '当前并非开局放村阶段' };
        }
        if (!respectsDistanceRule(state, command.vertexId)) {
          return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '该路口已被占或相邻路口已有村庄（需满足间隔法则）' };
        }
        return { valid: true };
      }

      case 'PLACE_SETUP_ROAD': {
        if (state.phase !== 'SETUP_ROAD') {
          return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '当前并非开局修路阶段' };
        }
        const validEdges = getValidSetupRoadEdges(state);
        if (!validEdges.includes(command.edgeId)) {
          return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '开局免费道路必须直接连在刚放好的村庄旁' };
        }
        return { valid: true };
      }

      case 'ROLL_DICE': {
        if (state.phase !== 'ROLL_OR_DEV') {
          return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '本回合已经掷过骰子' };
        }
        return { valid: true };
      }

      case 'MOVE_ROBBER': {
        if (state.phase !== 'MOVE_ROBBER') {
          return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '当前不能移动强盗' };
        }
        const validHexes = getValidRobberHexIds(state, actorId);
        if (!validHexes.includes(command.hexId)) {
          return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '该地块不能放置强盗（不可停在原地或受友善强盗保护）' };
        }
        const targets = getStealTargetsForHex(state, command.hexId, actorId);
        if (targets.length > 0 && command.stealTargetId && !targets.includes(command.stealTargetId)) {
          return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '指定的抢劫目标不在该地块旁或无手牌' };
        }
        return { valid: true };
      }

      case 'BUILD_ROAD': {
        if (state.phase !== 'MAIN_ACTION') {
          return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '请先掷骰再进行建造' };
        }
        if (!hasResources(actor.resources, CATAN_BUILD_COSTS.road)) {
          return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '建造道路需要 1 木材 + 1 砖块' };
        }
        if (!getValidRoadEdges(state, actorId).includes(command.edgeId)) {
          return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '该边无法修建道路或已达 15 条上限' };
        }
        return { valid: true };
      }

      case 'PLACE_FREE_ROAD': {
        if (state.phase !== 'ROAD_BUILDING' || state.freeRoadsRemaining <= 0) {
          return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '当前没有剩余免费道路额度' };
        }
        if (!getValidRoadEdges(state, actorId).includes(command.edgeId)) {
          return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '该边无法修建免费道路' };
        }
        return { valid: true };
      }

      case 'BUILD_SETTLEMENT': {
        if (state.phase !== 'MAIN_ACTION') {
          return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '当前阶段不能建造村庄' };
        }
        if (!hasResources(actor.resources, CATAN_BUILD_COSTS.settlement)) {
          return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '建造村庄需要 1 木 + 1 砖 + 1 羊 + 1 麦' };
        }
        if (!getValidBuildSettlementVertices(state, actorId).includes(command.vertexId)) {
          return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '该路口不符合道路相连与间隔法则，或已达 5 座村庄上限' };
        }
        return { valid: true };
      }

      case 'UPGRADE_CITY': {
        if (state.phase !== 'MAIN_ACTION') {
          return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '当前阶段不能升级城市' };
        }
        if (!hasResources(actor.resources, CATAN_BUILD_COSTS.city)) {
          return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '升级城市需要 2 小麦 + 3 矿石' };
        }
        if (!getValidUpgradeCityVertices(state, actorId).includes(command.vertexId)) {
          return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '请选择一座你自己的村庄进行升级，或已达 4 座城市上限' };
        }
        return { valid: true };
      }

      case 'BUY_DEV_CARD': {
        if (state.phase !== 'MAIN_ACTION') {
          return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '当前阶段不能购买发展卡' };
        }
        if (state.devDeck.length === 0) {
          return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '发展卡牌库已售罄' };
        }
        if (!hasResources(actor.resources, CATAN_BUILD_COSTS.dev_card)) {
          return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '购买发展卡需要 1 羊毛 + 1 小麦 + 1 矿石' };
        }
        return { valid: true };
      }

      case 'PLAY_DEV_CARD': {
        if (state.devCardPlayedThisTurn) {
          return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '每回合最多打出 1 张发展卡' };
        }
        const card = actor.devCards.find((c) => c.id === command.cardId && !c.played);
        if (!card) {
          return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '未找到可用的发展卡' };
        }
        if (card.kind === 'victory_point') {
          return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '胜利点卡已自动计入你的秘密总分，无需手动打出' };
        }
        if (card.boughtOnTurn >= state.turnCount) {
          return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '本回合刚买的发展卡需等到下回合才能打出' };
        }
        if (state.phase === 'ROLL_OR_DEV' && card.kind !== 'knight') {
          return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '掷骰前只能提前打出骑士卡' };
        }
        if (state.phase !== 'ROLL_OR_DEV' && state.phase !== 'MAIN_ACTION') {
          return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '当前阶段不能打出发展卡' };
        }
        if (card.kind === 'year_of_plenty' && (!command.targetResource || !command.secondResource)) {
          return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '丰收之年必须选择 2 份任意资源' };
        }
        if (card.kind === 'monopoly' && !command.targetResource) {
          return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '垄断卡必须指定要垄断的资源种类' };
        }
        return { valid: true };
      }

      case 'TRADE_BANK': {
        if (state.phase !== 'MAIN_ACTION') {
          return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '请先掷骰再进行银行/港口贸易' };
        }
        if (command.give === command.receive) {
          return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '换出和换入的资源不能相同' };
        }
        const rate = getBankTradeRates(state, actorId)[command.give];
        if (actor.resources[command.give] < rate) {
          return {
            valid: false,
            errorCode: ErrorCode.RULE_VIOLATION,
            errorMessage: `当前 ${CATAN_RESOURCE_LABELS[command.give]} 兑换比率为 ${rate}:1，你的库存不足`,
          };
        }
        return { valid: true };
      }

      case 'PROPOSE_TRADE': {
        if (state.phase !== 'MAIN_ACTION') {
          return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '请先掷骰再向好友发起交易' };
        }
        if (totalResources(command.give) <= 0 || totalResources(command.want) <= 0) {
          return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '交易双方均须至少包含 1 份资源' };
        }
        if (!hasResources(actor.resources, command.give)) {
          return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '你提供的资源数量超出当前手牌' };
        }
        return { valid: true };
      }

      case 'SPEND_WELFARE': {
        if (state.phase !== 'MAIN_ACTION' || !state.enabledDlcs.includes('welfare')) {
          return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '未开启卡坦福利扩展或当前不可兑换' };
        }
        if (actor.welfareCoins < 2) {
          return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '需要至少 2 枚福利金币才能兑换任意资源' };
        }
        return { valid: true };
      }

      case 'END_TURN': {
        if (state.phase !== 'MAIN_ACTION') {
          return { valid: false, errorCode: ErrorCode.RULE_VIOLATION, errorMessage: '请先完成当前掷骰或子阶段操作' };
        }
        return { valid: true };
      }
    }
  },

  applyCommand(
    state: CatanFullState,
    actorId: string,
    command: CatanCommand,
    rng: SeededRNG,
  ): ApplyResult<CatanFullState, CatanDomainEvent> {
    const next = cloneState(state);
    next.seq += 1;
    const events: CatanDomainEvent[] = [];
    const actor = getPlayer(next, actorId)!;

    switch (command.type) {
      case 'PLACE_SETUP_SETTLEMENT': {
        const round: 1 | 2 = next.setupStepIndex < next.players.length ? 1 : 2;
        next.buildings[command.vertexId] = { ownerId: actorId, kind: 'settlement' };
        next.lastSetupSettlementVertexId = command.vertexId;
        next.phase = 'SETUP_ROAD';
        events.push({
          type: 'SETUP_SETTLEMENT_PLACED',
          playerId: actorId,
          vertexId: command.vertexId,
          round,
        });

        // Official rule: 2nd settlement grants 1 starting resource from each adjacent non-desert hex
        if (round === 2) {
          const vTopo = CATAN_TOPOLOGY.vertexById[command.vertexId];
          const gained: string[] = [];
          for (const hId of vTopo.hexIds) {
            const hex = next.hexes.find((h) => h.id === hId);
            if (!hex) continue;
            const res = TERRAIN_TO_RESOURCE[hex.terrain];
            if (res) {
              actor.resources[res] += 1;
              gained.push(CATAN_RESOURCE_LABELS[res]);
            }
          }
          next.lastActionNote = `${actor.name} 放好第 2 座村庄并收获初始资源（${gained.join('、') || '无'}），请放置相邻道路`;
        } else {
          next.lastActionNote = `${actor.name} 放好第 1 座村庄，请放置相邻道路`;
        }
        updateSpecialAwards(next);
        break;
      }

      case 'PLACE_SETUP_ROAD': {
        next.roads[command.edgeId] = actorId;
        next.lastSetupSettlementVertexId = null;
        events.push({ type: 'SETUP_ROAD_PLACED', playerId: actorId, edgeId: command.edgeId });

        const order = getSetupOrder(next.players.map((p) => p.id));
        next.setupStepIndex += 1;
        if (next.setupStepIndex < order.length) {
          const nextActorId = order[next.setupStepIndex];
          const nextActor = getPlayer(next, nextActorId)!;
          const nextRound = next.setupStepIndex < next.players.length ? 1 : 2;
          next.currentTurnPlayerId = nextActorId;
          next.phase = 'SETUP_SETTLEMENT';
          next.lastActionNote = `轮到 ${nextActor.name} 放置第 ${nextRound} 座免费村庄`;
        } else {
          next.phase = 'ROLL_OR_DEV';
          next.turnCount = 1;
          next.currentTurnPlayerId = next.players[0].id;
          next.devCardPlayedThisTurn = false;
          next.lastActionNote = `开荒布阵完成！第 1 回合轮到 ${next.players[0].name} 掷骰`;
        }
        updateSpecialAwards(next);
        break;
      }

      case 'ROLL_DICE': {
        const die1 = rng.nextInt(1, 6);
        const die2 = rng.nextInt(1, 6);
        const total = die1 + die2;
        next.lastDice = [die1, die2];
        events.push({ type: 'DICE_ROLLED', playerId: actorId, die1, die2, total });

        if (total === 7) {
          const mustDiscard = next.players
            .filter((p) => totalResources(p.resources) > 7)
            .map((p) => p.id);
          next.robberReturnPhase = 'MAIN_ACTION';
          if (mustDiscard.length > 0) {
            next.pendingDiscardPlayerIds = mustDiscard;
            next.phase = 'DISCARD_SEVEN';
            next.lastActionNote = `${actor.name} 掷出 7 点（强盗袭来）！手牌超 7 张的玩家须先弃一半牌`;
          } else {
            next.phase = 'MOVE_ROBBER';
            next.lastActionNote = `${actor.name} 掷出 7 点！请点击任意地块移动强盗`;
          }
        } else {
          const gainedCountByPlayer = new Map<string, number>();
          for (const hex of next.hexes) {
            if (hex.numberToken !== total || hex.id === next.robberHexId) continue;
            const res = TERRAIN_TO_RESOURCE[hex.terrain];
            if (!res) continue;
            const topo = CATAN_TOPOLOGY.hexById[hex.id];
            for (const vId of topo.vertexIds) {
              const b = next.buildings[vId];
              if (!b) continue;
              const owner = getPlayer(next, b.ownerId);
              if (!owner) continue;
              const yieldAmt = b.kind === 'city' ? 2 : 1;
              owner.resources[res] += yieldAmt;
              gainedCountByPlayer.set(owner.id, (gainedCountByPlayer.get(owner.id) ?? 0) + yieldAmt);
            }
          }

          // Welfare DLC: players who received 0 resources on a non-7 roll gain 1 Welfare Coin
          if (next.enabledDlcs.includes('welfare')) {
            for (const p of next.players) {
              if ((gainedCountByPlayer.get(p.id) ?? 0) === 0) {
                p.welfareCoins += 1;
              }
            }
          }

          next.phase = 'MAIN_ACTION';
          next.lastActionNote = `${actor.name} 掷出 ${total} 点（${die1}+${die2}），进入建造与贸易阶段`;
        }
        break;
      }

      case 'DISCARD_RESOURCES': {
        const count = totalResources(command.resources);
        deductResources(actor.resources, command.resources);
        next.pendingDiscardPlayerIds = next.pendingDiscardPlayerIds.filter((id) => id !== actorId);
        events.push({ type: 'RESOURCES_DISCARDED', playerId: actorId, count });

        if (next.pendingDiscardPlayerIds.length === 0) {
          next.phase = 'MOVE_ROBBER';
          const mover = getPlayer(next, next.currentTurnPlayerId)!;
          next.lastActionNote = `弃牌完成！请 ${mover.name} 点击地块放置强盗`;
        } else {
          next.lastActionNote = `${actor.name} 弃置了 ${count} 张资源，等待其余玩家完成弃牌`;
        }
        break;
      }

      case 'MOVE_ROBBER': {
        next.robberHexId = command.hexId;
        const targets = getStealTargetsForHex(next, command.hexId, actorId);
        let stolenFromId: string | undefined;
        let stolenLabel = '';
        const chosenTargetId =
          command.stealTargetId && targets.includes(command.stealTargetId)
            ? command.stealTargetId
            : targets[0];

        if (chosenTargetId) {
          const victim = getPlayer(next, chosenTargetId)!;
          const pool: CatanResource[] = [];
          for (const r of CATAN_RESOURCES) {
            for (let i = 0; i < victim.resources[r]; i += 1) pool.push(r);
          }
          if (pool.length > 0) {
            const pick = pool[rng.nextInt(0, pool.length - 1)];
            victim.resources[pick] -= 1;
            actor.resources[pick] += 1;
            stolenFromId = victim.id;
            stolenLabel = `，并顺手抢走 ${victim.name} 1 张资源`;
          }
        }

        events.push({
          type: 'ROBBER_MOVED',
          playerId: actorId,
          hexId: command.hexId,
          ...(stolenFromId ? { stolenFromId } : {}),
        });
        next.phase = next.robberReturnPhase;
        next.lastActionNote = `${actor.name} 将强盗派往新地块${stolenLabel}`;
        break;
      }

      case 'BUILD_ROAD': {
        deductResources(actor.resources, CATAN_BUILD_COSTS.road);
        next.roads[command.edgeId] = actorId;
        events.push({ type: 'ROAD_BUILT', playerId: actorId, edgeId: command.edgeId });
        next.lastActionNote = `${actor.name} 修建了 1 条新道路`;
        checkVictory(next, events);
        break;
      }

      case 'PLACE_FREE_ROAD': {
        next.roads[command.edgeId] = actorId;
        next.freeRoadsRemaining = Math.max(0, next.freeRoadsRemaining - 1);
        events.push({ type: 'ROAD_BUILT', playerId: actorId, edgeId: command.edgeId, free: true });

        if (!checkVictory(next, events)) {
          const moreValid = getValidRoadEdges(next, actorId);
          if (next.freeRoadsRemaining === 0 || moreValid.length === 0) {
            next.freeRoadsRemaining = 0;
            next.phase = 'MAIN_ACTION';
            next.lastActionNote = `${actor.name} 完成了【道路建设】免费修路！`;
          } else {
            next.lastActionNote = `${actor.name} 免费修好 1 条路，还可再免费放置 1 条道路`;
          }
        }
        break;
      }

      case 'BUILD_SETTLEMENT': {
        deductResources(actor.resources, CATAN_BUILD_COSTS.settlement);
        next.buildings[command.vertexId] = { ownerId: actorId, kind: 'settlement' };
        events.push({ type: 'SETTLEMENT_BUILT', playerId: actorId, vertexId: command.vertexId });
        next.lastActionNote = `${actor.name} 建成了 1 座新村庄（+1 胜利点）！`;
        checkVictory(next, events);
        break;
      }

      case 'UPGRADE_CITY': {
        deductResources(actor.resources, CATAN_BUILD_COSTS.city);
        next.buildings[command.vertexId] = { ownerId: actorId, kind: 'city' };
        events.push({ type: 'CITY_UPGRADED', playerId: actorId, vertexId: command.vertexId });
        next.lastActionNote = `${actor.name} 将村庄升级为宏伟城市（+1 胜利点，产量翻倍）！`;
        checkVictory(next, events);
        break;
      }

      case 'BUY_DEV_CARD': {
        deductResources(actor.resources, CATAN_BUILD_COSTS.dev_card);
        const kind = next.devDeck.shift()!;
        actor.devCards.push({
          id: `dev_${next.nextDevCardSeq}`,
          kind,
          boughtOnTurn: next.turnCount,
          played: false,
        });
        next.nextDevCardSeq += 1;
        events.push({ type: 'DEV_CARD_BOUGHT', playerId: actorId });
        next.lastActionNote = `${actor.name} 抽取了 1 张神秘发展卡`;
        checkVictory(next, events);
        break;
      }

      case 'PLAY_DEV_CARD': {
        const card = actor.devCards.find((c) => c.id === command.cardId)!;
        card.played = true;
        next.devCardPlayedThisTurn = true;
        events.push({ type: 'DEV_CARD_PLAYED', playerId: actorId, kind: card.kind });

        if (card.kind === 'knight') {
          actor.playedKnights += 1;
          next.robberReturnPhase = next.phase === 'ROLL_OR_DEV' ? 'ROLL_OR_DEV' : 'MAIN_ACTION';
          if (!checkVictory(next, events)) {
            next.phase = 'MOVE_ROBBER';
            next.lastActionNote = `${actor.name} 打出【骑士卡】（累计 ${actor.playedKnights} 骑），请移动强盗！`;
          }
        } else if (card.kind === 'road_building') {
          const valid = getValidRoadEdges(next, actorId);
          const remainingAllowance = CATAN_PIECE_LIMITS.roads - countRoads(next, actorId);
          const grant = Math.min(2, remainingAllowance, valid.length);
          if (grant > 0) {
            next.freeRoadsRemaining = grant;
            next.phase = 'ROAD_BUILDING';
            next.lastActionNote = `${actor.name} 打出【道路建设】，请免费放置 ${grant} 条道路！`;
          } else {
            next.lastActionNote = `${actor.name} 打出【道路建设】（当前无可用路位）`;
          }
        } else if (card.kind === 'year_of_plenty') {
          const r1 = command.targetResource!;
          const r2 = command.secondResource!;
          actor.resources[r1] += 1;
          actor.resources[r2] += 1;
          next.lastActionNote = `${actor.name} 打出【丰收之年】，获得 ${CATAN_RESOURCE_LABELS[r1]} + ${CATAN_RESOURCE_LABELS[r2]}！`;
        } else if (card.kind === 'monopoly') {
          const res = command.targetResource!;
          let stolenTotal = 0;
          for (const p of next.players) {
            if (p.id === actorId) continue;
            stolenTotal += p.resources[res];
            p.resources[res] = 0;
          }
          actor.resources[res] += stolenTotal;
          next.lastActionNote = `${actor.name} 打出【垄断】，收走了全岛所有 ${CATAN_RESOURCE_LABELS[res]}（共 ${stolenTotal} 张）！`;
        }
        break;
      }

      case 'TRADE_BANK': {
        const rate = getBankTradeRates(next, actorId)[command.give];
        actor.resources[command.give] -= rate;
        actor.resources[command.receive] += 1;
        events.push({
          type: 'BANK_TRADED',
          playerId: actorId,
          give: command.give,
          giveCount: rate,
          receive: command.receive,
        });
        next.lastActionNote = `${actor.name} 通过海港/银行用 ${rate} ${CATAN_RESOURCE_LABELS[command.give]} 换取了 1 ${CATAN_RESOURCE_LABELS[command.receive]}`;
        break;
      }

      case 'PROPOSE_TRADE': {
        const give = emptyResourceBundle();
        const want = emptyResourceBundle();
        addResources(give, command.give);
        addResources(want, command.want);
        next.activeTrade = {
          proposerId: actorId,
          give,
          want,
          declinedBy: [],
        };
        next.phase = 'TRADE_OFFER';
        next.lastActionNote = `${actor.name} 向全桌发起了资源交换报价！`;
        break;
      }

      case 'RESPOND_TRADE': {
        const trade = next.activeTrade!;
        const proposer = getPlayer(next, trade.proposerId)!;
        if (command.accept) {
          deductResources(proposer.resources, trade.give);
          addResources(proposer.resources, trade.want);
          deductResources(actor.resources, trade.want);
          addResources(actor.resources, trade.give);
          next.activeTrade = null;
          next.phase = 'MAIN_ACTION';
          events.push({
            type: 'PLAYER_TRADED',
            proposerId: proposer.id,
            accepterId: actor.id,
          });
          next.lastActionNote = `${actor.name} 接受了 ${proposer.name} 的报价，交易达成！`;
        } else {
          trade.declinedBy.push(actorId);
          const remaining = next.players.filter(
            (p) => p.id !== trade.proposerId && !trade.declinedBy.includes(p.id),
          );
          if (remaining.length === 0) {
            next.activeTrade = null;
            next.phase = 'MAIN_ACTION';
            next.lastActionNote = `全桌婉拒了 ${proposer.name} 的交易报价`;
          } else {
            next.lastActionNote = `${actor.name} 婉拒了交易，等待其他玩家回应`;
          }
        }
        break;
      }

      case 'CANCEL_TRADE': {
        next.activeTrade = null;
        next.phase = 'MAIN_ACTION';
        next.lastActionNote = `${actor.name} 撤回了交易报价`;
        break;
      }

      case 'SPEND_WELFARE': {
        actor.welfareCoins -= 2;
        actor.resources[command.resource] += 1;
        events.push({ type: 'WELFARE_SPENT', playerId: actorId, resource: command.resource });
        next.lastActionNote = `${actor.name} 消耗 2 枚福利金币兑换了 1 张${CATAN_RESOURCE_LABELS[command.resource]}！`;
        break;
      }

      case 'END_TURN': {
        const curIdx = next.players.findIndex((p) => p.id === actorId);
        const nextPlayer = next.players[(curIdx + 1) % next.players.length];
        next.currentTurnPlayerId = nextPlayer.id;
        next.turnCount += 1;
        next.devCardPlayedThisTurn = false;
        next.activeTrade = null;
        next.phase = 'ROLL_OR_DEV';
        next.lastActionNote = `第 ${next.turnCount} 回合：轮到 ${nextPlayer.name} 掷骰`;
        break;
      }
    }

    next.rngCursor = rng.getCursor();
    next.pendingInteraction = buildPendingInteraction(next);
    return { nextState: next, events };
  },

  projectViewForPlayer(state: CatanFullState, playerId: string): CatanPlayerView {
    const setupRound: 1 | 2 | null =
      state.phase === 'SETUP_SETTLEMENT' || state.phase === 'SETUP_ROAD'
        ? state.setupStepIndex < state.players.length
          ? 1
          : 2
        : null;

    return {
      gameId: 'catan',
      seq: state.seq,
      enabledDlcs: [...state.enabledDlcs],
      phase: state.phase,
      turnCount: state.turnCount,
      setupRound,
      currentTurnPlayerId: state.currentTurnPlayerId,
      lastDice: state.lastDice ? [...state.lastDice] : null,
      robberHexId: state.robberHexId,
      devDeckCount: state.devDeck.length,
      freeRoadsRemaining: state.freeRoadsRemaining,
      longestRoadOwnerId: state.longestRoadOwnerId,
      largestArmyOwnerId: state.largestArmyOwnerId,
      harbormasterOwnerId: state.harbormasterOwnerId,
      activeTrade: state.activeTrade ? structuredClone(state.activeTrade) : null,
      pendingDiscardPlayerIds: [...state.pendingDiscardPlayerIds],
      lastActionNote: state.lastActionNote,
      hexes: state.hexes.map((h) => ({ ...h })),
      harbors: state.harbors.map((h) => ({ ...h, vertexIds: [...h.vertexIds] as [string, string] })),
      buildings: structuredClone(state.buildings),
      roads: { ...state.roads },
      players: projectPlayers(state, playerId),
      winnerIds: [...state.winnerIds],
      pendingInteraction: state.pendingInteraction,
      availableActions: computeAvailableActions(state, playerId),
    };
  },

  projectViewForSpectator(state: CatanFullState): CatanPlayerView {
    const setupRound: 1 | 2 | null =
      state.phase === 'SETUP_SETTLEMENT' || state.phase === 'SETUP_ROAD'
        ? state.setupStepIndex < state.players.length
          ? 1
          : 2
        : null;

    return {
      gameId: 'catan',
      seq: state.seq,
      enabledDlcs: [...state.enabledDlcs],
      phase: state.phase,
      turnCount: state.turnCount,
      setupRound,
      currentTurnPlayerId: state.currentTurnPlayerId,
      lastDice: state.lastDice ? [...state.lastDice] : null,
      robberHexId: state.robberHexId,
      devDeckCount: state.devDeck.length,
      freeRoadsRemaining: state.freeRoadsRemaining,
      longestRoadOwnerId: state.longestRoadOwnerId,
      largestArmyOwnerId: state.largestArmyOwnerId,
      harbormasterOwnerId: state.harbormasterOwnerId,
      activeTrade: state.activeTrade ? structuredClone(state.activeTrade) : null,
      pendingDiscardPlayerIds: [...state.pendingDiscardPlayerIds],
      lastActionNote: state.lastActionNote,
      hexes: state.hexes.map((h) => ({ ...h })),
      harbors: state.harbors.map((h) => ({ ...h, vertexIds: [...h.vertexIds] as [string, string] })),
      buildings: structuredClone(state.buildings),
      roads: { ...state.roads },
      players: projectPlayers(state, null),
      winnerIds: [...state.winnerIds],
      pendingInteraction: state.pendingInteraction,
      availableActions: null,
    };
  },

  extractMatchResult(state: CatanFullState): MatchSummary | null {
    if (state.phase !== 'FINISHED') return null;

    const sorted = [...state.players].sort((a, b) => {
      const aWin = state.winnerIds.includes(a.id) ? 0 : 1;
      const bWin = state.winnerIds.includes(b.id) ? 0 : 1;
      if (aWin !== bWin) return aWin - bWin;
      const vpDiff = computeTotalVP(state, b.id) - computeTotalVP(state, a.id);
      if (vpDiff !== 0) return vpDiff;
      return countBuildings(state, b.id).cities - countBuildings(state, a.id).cities;
    });

    const rankings: PlayerRankEntry[] = sorted.map((p, idx) => {
      const { settlements, cities } = countBuildings(state, p.id);
      const vp = computeTotalVP(state, p.id);
      return {
        playerId: p.id,
        nickname: p.name,
        rank: idx + 1,
        score: vp,
        breakdown: {
          村庄: settlements,
          城市: cities,
          最长道路: state.longestRoadOwnerId === p.id ? '+2' : 0,
          最大骑士军: state.largestArmyOwnerId === p.id ? '+2' : 0,
          ...(state.enabledDlcs.includes('harbormaster')
            ? { 港口霸主: state.harbormasterOwnerId === p.id ? '+2' : 0 }
            : {}),
        },
      };
    });

    return {
      gameId: 'catan',
      winnerIds: [...state.winnerIds],
      rankings,
      totalTurnsOrDays: state.turnCount,
      finishedAt: '',
    };
  },
};
