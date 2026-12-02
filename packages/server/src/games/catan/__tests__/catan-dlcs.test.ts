import { describe, expect, it } from 'vitest';
import { CATAN_TOPOLOGY, type CatanCommand, type CatanPlayerView } from '@deskgame/shared';
import { DeterministicRNG } from '../../../engine/rng.js';
import { catanModule } from '../module.js';
import type { CatanFullState } from '../state.js';

function createDlcMatch(enabledDlcs: string[], seed = 8801): { state: CatanFullState; rng: DeterministicRNG } {
  const rng = new DeterministicRNG(seed);
  const players = [
    { id: 'p1', name: '玩家1', seatIndex: 0 },
    { id: 'p2', name: '玩家2', seatIndex: 1 },
    { id: 'p3', name: '玩家3', seatIndex: 2 },
  ];
  const state = catanModule.setupGame(players, { enabledDlcs }, rng);
  return { state, rng };
}

function exec(state: CatanFullState, actorId: string, cmd: CatanCommand, rng: DeterministicRNG) {
  const v = catanModule.validateCommand(state, actorId, cmd);
  expect(v.valid, v.valid ? '' : `${cmd.type} failed: ${v.errorMessage}`).toBe(true);
  return catanModule.applyCommand(state, actorId, cmd, rng).nextState;
}

describe('Catan 3 Official Modular DLCs', () => {
  it('DLC 1 (friendly_robber): blocks placing robber on hex adjacent to a 2-VP player', () => {
    const { state, rng } = createDlcMatch(['friendly_robber'], 8811);
    state.phase = 'MOVE_ROBBER';
    state.currentTurnPlayerId = 'p1';
    // Give p2 only 2 VP (2 settlements) on a non-desert hex
    const targetHex = state.hexes.find((h) => h.id !== state.robberHexId)!;
    const topo = CATAN_TOPOLOGY.hexById[targetHex.id];
    state.buildings[topo.vertexIds[0]] = { ownerId: 'p2', kind: 'settlement' };
    state.buildings[topo.vertexIds[2]] = { ownerId: 'p2', kind: 'settlement' };

    // Friendly robber blocks placing robber on targetHex because p2 only has 2 VP
    const blocked = catanModule.validateCommand(state, 'p1', {
      type: 'MOVE_ROBBER',
      hexId: targetHex.id,
    });
    expect(blocked.valid).toBe(false);

    // Once p2 upgrades to 3 VP, robber placement is allowed!
    state.buildings[topo.vertexIds[0]] = { ownerId: 'p2', kind: 'city' };
    const afterMove = exec(state, 'p1', { type: 'MOVE_ROBBER', hexId: targetHex.id }, rng);
    expect(afterMove.robberHexId).toBe(targetHex.id);
  });

  it('DLC 2 (harbormaster): awards +2 VP Harbormaster trophy at >=3 harbor points', () => {
    const { state, rng } = createDlcMatch(['harbormaster'], 8822);
    state.phase = 'MAIN_ACTION';
    state.currentTurnPlayerId = 'p1';
    state.players[0].resources = { wood: 5, brick: 5, sheep: 5, wheat: 5, ore: 5 };

    // Place settlement on harbor 0 (1 pt) and another on harbor 1 (1 pt)
    const h0v = state.harbors[0].vertexIds[0];
    const h1v = state.harbors[1].vertexIds[0];
    state.buildings[h0v] = { ownerId: 'p1', kind: 'settlement' };
    state.buildings[h1v] = { ownerId: 'p1', kind: 'settlement' };

    // Upgrading h0v to city gives 2 + 1 = 3 harbor points -> claims Harbormaster (+2 VP)!
    const afterCity = exec(state, 'p1', { type: 'UPGRADE_CITY', vertexId: h0v }, rng);
    expect(afterCity.harbormasterOwnerId).toBe('p1');
    const view = catanModule.projectViewForPlayer(afterCity, 'p1') as CatanPlayerView;
    const p1 = view.players.find((p) => p.playerId === 'p1')!;
    expect(p1.hasHarbormaster).toBe(true);
    expect(p1.harborPoints).toBe(3);
    expect(p1.publicVictoryPoints).toBe(5); // 2 (city) + 1 (settlement) + 2 (harbormaster)
  });

  it('DLC 3 (welfare): grants Welfare Coin on 0-yield non-7 roll and exchanges 2 coins for any resource', () => {
    const { state, rng } = createDlcMatch(['welfare'], 8833);
    state.phase = 'ROLL_OR_DEV';
    state.currentTurnPlayerId = 'p1';
    // No buildings -> any non-7 roll gives every player 0 yield -> +1 welfare coin
    let s = state;
    for (let i = 0; i < 6 && s.players[0].welfareCoins < 2; i += 1) {
      s.phase = 'ROLL_OR_DEV';
      s.currentTurnPlayerId = 'p1';
      s = exec(s, 'p1', { type: 'ROLL_DICE' }, rng);
      if (s.phase === 'MOVE_ROBBER') {
        const otherHex = s.hexes.find((h) => h.id !== s.robberHexId)!.id;
        s = exec(s, 'p1', { type: 'MOVE_ROBBER', hexId: otherHex }, rng);
      }
    }
    expect(s.players[0].welfareCoins).toBeGreaterThanOrEqual(2);
    s.phase = 'MAIN_ACTION';
    const coinsBefore = s.players[0].welfareCoins;
    const oreBefore = s.players[0].resources.ore;
    const afterSpend = exec(s, 'p1', { type: 'SPEND_WELFARE', resource: 'ore' }, rng);
    expect(afterSpend.players[0].welfareCoins).toBe(coinsBefore - 2);
    expect(afterSpend.players[0].resources.ore).toBe(oreBefore + 1);
  });
});
