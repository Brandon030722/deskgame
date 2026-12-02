import { describe, expect, it } from 'vitest';
import {
  CATAN_DEV_DECK_COMPOSITION,
  CATAN_RESOURCES,
  CATAN_TOPOLOGY,
  totalResources,
  type CatanCommand,
  type CatanPlayerView,
} from '@deskgame/shared';
import { DeterministicRNG } from '../../../engine/rng.js';
import { catanModule, computeLongestRoadLength } from '../module.js';
import type { CatanFullState } from '../state.js';

function createMatch(
  playerCount = 4,
  enabledDlcs: string[] = [],
  seed = 7701,
): { state: CatanFullState; rng: DeterministicRNG } {
  const rng = new DeterministicRNG(seed);
  const players = Array.from({ length: playerCount }, (_, idx) => ({
    id: `p${idx + 1}`,
    name: `开拓者${idx + 1}`,
    seatIndex: idx,
  }));
  const state = catanModule.setupGame(players, { enabledDlcs }, rng);
  return { state, rng };
}

function exec(state: CatanFullState, actorId: string, cmd: CatanCommand, rng: DeterministicRNG) {
  const v = catanModule.validateCommand(state, actorId, cmd);
  expect(
    v.valid,
    v.valid ? '' : `Expected valid for ${cmd.type}, got ${v.errorCode}: ${v.errorMessage}`,
  ).toBe(true);
  return catanModule.applyCommand(state, actorId, cmd, rng).nextState;
}

function completeSnakeSetup(state: CatanFullState, rng: DeterministicRNG): CatanFullState {
  let s = state;
  while (s.phase === 'SETUP_SETTLEMENT' || s.phase === 'SETUP_ROAD') {
    const actor = s.currentTurnPlayerId;
    const view = catanModule.projectViewForPlayer(s, actor) as CatanPlayerView;
    const a = view.availableActions!;
    if (s.phase === 'SETUP_SETTLEMENT') {
      s = exec(s, actor, { type: 'PLACE_SETUP_SETTLEMENT', vertexId: a.validSetupSettlementVertices[0] }, rng);
    } else {
      s = exec(s, actor, { type: 'PLACE_SETUP_ROAD', edgeId: a.validSetupRoadEdges[0] }, rng);
    }
  }
  return s;
}

describe('Catan Core Rules Engine', () => {
  it('builds exact official topology (19 hexes, 54 vertices, 72 edges, 9 harbors, 25 dev cards, no adjacent 6/8)', () => {
    expect(CATAN_TOPOLOGY.hexes).toHaveLength(19);
    expect(CATAN_TOPOLOGY.vertices).toHaveLength(54);
    expect(CATAN_TOPOLOGY.edges).toHaveLength(72);
    expect(CATAN_TOPOLOGY.harborSlots).toHaveLength(9);
    expect(CATAN_DEV_DECK_COMPOSITION).toHaveLength(25);

    const { state } = createMatch(4, [], 7702);
    expect(state.hexes).toHaveLength(19);
    expect(state.hexes.filter((h) => h.terrain === 'desert')).toHaveLength(1);
    expect(state.devDeck).toHaveLength(25);

    // Ensure no two red numbers (6/8) touch each other
    const tokenByHex = new Map(state.hexes.map((h) => [h.id, h.numberToken]));
    for (const topo of CATAN_TOPOLOGY.hexes) {
      const t = tokenByHex.get(topo.id);
      if (t !== 6 && t !== 8) continue;
      for (const adj of topo.adjacentHexIds) {
        const adjT = tokenByHex.get(adj);
        expect(adjT === 6 || adjT === 8).toBe(false);
      }
    }
  });

  it('runs 2-round snake setup draft, grants round-2 starting resources, and enforces anti-cheat privacy', () => {
    const { state: init, rng } = createMatch(3, [], 7703);
    const afterSetup = completeSnakeSetup(init, rng);

    expect(afterSetup.phase).toBe('ROLL_OR_DEV');
    expect(afterSetup.turnCount).toBe(1);
    expect(afterSetup.currentTurnPlayerId).toBe('p1');
    expect(Object.keys(afterSetup.buildings)).toHaveLength(6);
    expect(Object.keys(afterSetup.roads)).toHaveLength(6);

    // Each player got starting resources from their 2nd settlement (at least 1 non-desert hex)
    for (const p of afterSetup.players) {
      expect(totalResources(p.resources)).toBeGreaterThanOrEqual(1);
    }

    // Anti-cheat projection check
    const p1View = catanModule.projectViewForPlayer(afterSetup, 'p1');
    const specView = catanModule.projectViewForSpectator(afterSetup);
    expect(p1View.players.find((p) => p.playerId === 'p1')!.resources).not.toBeNull();
    expect(p1View.players.find((p) => p.playerId === 'p2')!.resources).toBeNull();
    expect(p1View.players.find((p) => p.playerId === 'p2')!.devCards).toBeNull();
    expect(specView.availableActions).toBeNull();
    expect(specView.players.every((p) => p.resources === null && p.devCards === null)).toBe(true);
  });

  it('computes Longest Road (+2 VP) accurately and breaks continuity when an opponent builds in the middle', () => {
    const { state: init, rng } = createMatch(3, [], 7704);
    const state = completeSnakeSetup(init, rng);
    state.phase = 'MAIN_ACTION';
    state.currentTurnPlayerId = 'p1';
    state.roads = {};
    state.buildings = {};

    // Build a 5-edge continuous chain along hex h9 perimeter
    const hexTopo = CATAN_TOPOLOGY.hexById['h9'];
    for (let i = 0; i < 5; i += 1) {
      state.roads[hexTopo.edgeIds[i]] = 'p1';
    }
    expect(computeLongestRoadLength(state, 'p1')).toBe(5);

    // Give p1 resources and build 1 more road to trigger award update
    state.players[0].resources = { wood: 5, brick: 5, sheep: 5, wheat: 5, ore: 5 };
    const afterRoad = exec(state, 'p1', { type: 'BUILD_ROAD', edgeId: hexTopo.edgeIds[5] }, rng);
    expect(afterRoad.longestRoadOwnerId).toBe('p1');

    // Opponent builds a settlement on vertex 2 splitting the 6-loop -> still checks continuity cleanly
    afterRoad.buildings[hexTopo.vertexIds[2]] = { ownerId: 'p2', kind: 'settlement' };
    afterRoad.buildings[hexTopo.vertexIds[5]] = { ownerId: 'p2', kind: 'settlement' };
    expect(computeLongestRoadLength(afterRoad, 'p1')).toBe(3);
  });

  it('supports Building, City Upgrade, Bank Trade, Player Trade, Dev Cards & 10-VP Victory', () => {
    const { state: init, rng } = createMatch(3, [], 7705);
    let s = completeSnakeSetup(init, rng);
    s.phase = 'MAIN_ACTION';
    s.currentTurnPlayerId = 'p1';
    s.players[0].resources = { wood: 10, brick: 10, sheep: 15, wheat: 15, ore: 15 };
    s.players[1].resources = { wood: 3, brick: 3, sheep: 3, wheat: 3, ore: 3 };

    // Bank 4:1 trade
    s = exec(s, 'p1', { type: 'TRADE_BANK', give: 'wood', receive: 'ore' }, rng);

    // Player-to-player trade offer & accept
    s = exec(s, 'p1', { type: 'PROPOSE_TRADE', give: { brick: 1 }, want: { sheep: 1 } }, rng);
    expect(s.phase).toBe('TRADE_OFFER');
    s = exec(s, 'p2', { type: 'RESPOND_TRADE', accept: true }, rng);
    expect(s.phase).toBe('MAIN_ACTION');

    // Upgrade both initial settlements to cities (+2 VP -> 4 VP total)
    const mySettlements = Object.entries(s.buildings)
      .filter(([, b]) => b.ownerId === 'p1' && b.kind === 'settlement')
      .map(([vId]) => vId);
    for (const vId of mySettlements) {
      s = exec(s, 'p1', { type: 'UPGRADE_CITY', vertexId: vId }, rng);
    }

    // Buy a dev card and grant enough hidden VP dev cards to trigger immediate 10-VP win
    s.devDeck = ['victory_point', 'victory_point', 'victory_point', 'victory_point', 'victory_point', 'victory_point'];
    for (let i = 0; i < 6 && s.phase !== 'FINISHED'; i += 1) {
      s = exec(s, 'p1', { type: 'BUY_DEV_CARD' }, rng);
    }

    expect(s.phase).toBe('FINISHED');
    expect(s.winnerIds).toEqual(['p1']);
    const result = catanModule.extractMatchResult!(s);
    expect(result).not.toBeNull();
    expect(result!.rankings[0].playerId).toBe('p1');
    expect(result!.rankings[0].score).toBeGreaterThanOrEqual(10);
  });

  it('handles rolling 7 discard flow (>7 cards must discard half) and robber steal', () => {
    const { state: init, rng } = createMatch(3, [], 7706);
    let s = completeSnakeSetup(init, rng);
    s.phase = 'DISCARD_SEVEN';
    s.currentTurnPlayerId = 'p1';
    s.players[1].resources = { wood: 4, brick: 4, sheep: 0, wheat: 0, ore: 0 }; // 8 cards -> discard 4
    s.pendingDiscardPlayerIds = ['p2'];

    // Wrong count rejected
    const bad = catanModule.validateCommand(s, 'p2', {
      type: 'DISCARD_RESOURCES',
      resources: { wood: 2 },
    });
    expect(bad.valid).toBe(false);

    s = exec(s, 'p2', { type: 'DISCARD_RESOURCES', resources: { wood: 2, brick: 2 } }, rng);
    expect(s.phase).toBe('MOVE_ROBBER');
    expect(totalResources(s.players[1].resources)).toBe(4);

    // Move robber onto a hex touching p2 and steal 1 card
    const p2Vertex = Object.entries(s.buildings).find(([, b]) => b.ownerId === 'p2')![0];
    const targetHex = CATAN_TOPOLOGY.vertexById[p2Vertex].hexIds.find((h) => h !== s.robberHexId)!;
    const p1Before = totalResources(s.players[0].resources);
    s = exec(s, 'p1', { type: 'MOVE_ROBBER', hexId: targetHex, stealTargetId: 'p2' }, rng);
    expect(s.phase).toBe('MAIN_ACTION');
    expect(totalResources(s.players[0].resources)).toBe(p1Before + 1);
    expect(totalResources(s.players[1].resources)).toBe(3);
    expect(CATAN_RESOURCES.length).toBe(5);
  });
});
