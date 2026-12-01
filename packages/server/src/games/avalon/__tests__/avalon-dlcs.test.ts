import { describe, expect, it } from 'vitest';
import type { AvalonCommand } from '@deskgame/shared';
import { DeterministicRNG } from '../../../engine/index.js';
import { avalonModule } from '../module.js';
import type { AvalonFullState } from '../state.js';

function makePlayers(count: number) {
  return Array.from({ length: count }, (_, i) => ({
    id: `p${i + 1}`,
    name: `骑士${i + 1}`,
    seatIndex: i,
  }));
}

function step(
  state: AvalonFullState,
  actorId: string,
  cmd: AvalonCommand,
  rng: DeterministicRNG,
): AvalonFullState {
  const val = avalonModule.validateCommand(state, actorId, cmd);
  expect(val.valid, val.errorMessage).toBe(true);
  return avalonModule.applyCommand(state, actorId, cmd, rng).nextState;
}

describe('Avalon Official 4 DLCs (Percival/Morgana, Mordred/Oberon, Lady, Excalibur)', () => {
  it('supports percival_morgana & mordred_oberon night vision isolation cleanly (5p & 10p)', () => {
    const s5 = avalonModule.setupGame(
      makePlayers(5),
      { enabledDlcs: ['percival_morgana', 'mordred_oberon'] },
      new DeterministicRNG(33),
    );
    expect(s5.rolePool).toContain('merlin');
    expect(s5.rolePool).toContain('percival');
    expect(s5.rolePool).toContain('morgana');
    expect(s5.rolePool).toContain('mordred');
    // In 5p 2-evil combined DLC, Morgana holds assassin authority cleanly
    const morgana = s5.players.find((p) => p.role === 'morgana')!;
    expect(s5.assassinPlayerId).toBe(morgana.id);

    const merlin5 = s5.players.find((p) => p.role === 'merlin')!;
    const merlin5Vision = avalonModule.projectViewForPlayer(s5, merlin5.id).myVision;
    // Mordred must stay invisible to Merlin! Only Morgana is seen.
    expect(merlin5Vision.map((v) => v.playerId)).toEqual([morgana.id]);

    const percival5 = s5.players.find((p) => p.role === 'percival')!;
    const percival5Vision = avalonModule.projectViewForPlayer(s5, percival5.id).myVision;
    expect(percival5Vision.map((v) => v.playerId).sort()).toEqual([merlin5.id, morgana.id].sort());
    expect(percival5Vision.every((v) => v.tag === 'MYSTIC_PAIR')).toBe(true);

    // In 10p all 4 evil special roles exist: Oberon is invisible to fellow evil AND sees no one
    const s10 = avalonModule.setupGame(
      makePlayers(10),
      { enabledDlcs: ['percival_morgana', 'mordred_oberon'] },
      new DeterministicRNG(44),
    );
    const oberon = s10.players.find((p) => p.role === 'oberon')!;
    const assassin = s10.players.find((p) => p.role === 'assassin')!;
    const mordred = s10.players.find((p) => p.role === 'mordred')!;
    const merlin10 = s10.players.find((p) => p.role === 'merlin')!;

    expect(avalonModule.projectViewForPlayer(s10, oberon.id).myVision).toHaveLength(0);
    const assassinVisionIds = avalonModule.projectViewForPlayer(s10, assassin.id).myVision.map((v) => v.playerId);
    expect(assassinVisionIds).not.toContain(oberon.id);
    expect(assassinVisionIds).toContain(mordred.id);

    // Merlin still sees Oberon, but does NOT see Mordred!
    const merlin10VisionIds = avalonModule.projectViewForPlayer(s10, merlin10.id).myVision.map((v) => v.playerId);
    expect(merlin10VisionIds).toContain(oberon.id);
    expect(merlin10VisionIds).not.toContain(mordred.id);
  });

  it('executes Excalibur private peek & card inversion and Lady of the Lake inspection & token transfer', () => {
    const rng = new DeterministicRNG(505);
    let state = avalonModule.setupGame(
      makePlayers(6),
      { enabledDlcs: ['excalibur', 'lady_of_the_lake'] },
      rng,
    );

    const goodPlayers = state.players.filter((p) => p.alignment === 'GOOD');
    const evilPlayers = state.players.filter((p) => p.alignment === 'EVIL');

    // Quest 1 (team size 2) with Excalibur enabled: must assign Excalibur to non-leader teammate
    const leader1 = state.players[state.leaderIndex].id;
    const otherEvil = evilPlayers.find((p) => p.id !== leader1) ?? evilPlayers[0];
    const excalHolder = goodPlayers.find((p) => p.id !== leader1 && p.id !== otherEvil.id)!;
    const team1 = leader1 === otherEvil.id ? [leader1, excalHolder.id] : [otherEvil.id, excalHolder.id];

    expect(
      avalonModule.validateCommand(state, leader1, {
        type: 'PROPOSE_TEAM',
        teamIds: team1,
      }).valid,
    ).toBe(false);

    state = step(
      state,
      leader1,
      { type: 'PROPOSE_TEAM', teamIds: team1, excaliburHolderId: excalHolder.id },
      rng,
    );
    for (const p of state.players) {
      state = step(state, p.id, { type: 'VOTE_TEAM', vote: 'APPROVE' }, rng);
    }

    for (const id of team1) {
      const card = id === otherEvil.id ? 'FAIL' : 'SUCCESS';
      state = step(state, id, { type: 'SUBMIT_QUEST_CARD', result: card }, rng);
    }

    expect(state.phase).toBe('EXCALIBUR_CHOICE');
    // Excalibur holder flips Evil teammate's FAIL into SUCCESS!
    state = step(
      state,
      excalHolder.id,
      { type: 'USE_EXCALIBUR', targetPlayerId: otherEvil.id },
      rng,
    );

    // Quest 1 now SUCCEEDS! Excalibur private peek visible ONLY to holder
    expect(state.quests[0].status).toBe('SUCCEEDED');
    expect(state.quests[0].failCount).toBe(0);
    const holderView = avalonModule.projectViewForPlayer(state, excalHolder.id);
    expect(holderView.myExcaliburPeeks).toHaveLength(1);
    expect(holderView.myExcaliburPeeks[0].originalCard).toBe('FAIL');
    expect(holderView.myExcaliburPeeks[0].flippedToCard).toBe('SUCCESS');

    const otherView = avalonModule.projectViewForPlayer(state, otherEvil.id);
    expect(otherView.myExcaliburPeeks).toHaveLength(0);

    // Quest 2 (team size 3): resolve without Excalibur swap -> triggers LADY_OF_THE_LAKE!
    const leader2 = state.players[state.leaderIndex].id;
    const holderQ2 = goodPlayers.find((p) => p.id !== leader2)!;
    const team2 = Array.from(new Set([holderQ2.id, ...goodPlayers.map((p) => p.id)])).slice(0, 3);
    state = step(
      state,
      leader2,
      { type: 'PROPOSE_TEAM', teamIds: team2, excaliburHolderId: holderQ2.id },
      rng,
    );
    for (const p of state.players) {
      state = step(state, p.id, { type: 'VOTE_TEAM', vote: 'APPROVE' }, rng);
    }
    for (const id of team2) {
      state = step(state, id, { type: 'SUBMIT_QUEST_CARD', result: 'SUCCESS' }, rng);
    }
    state = step(state, holderQ2.id, { type: 'USE_EXCALIBUR', targetPlayerId: null }, rng);

    expect(state.phase).toBe('LADY_OF_THE_LAKE');
    const ladyHolder = state.ladyHolderId!;
    const inspectTarget = state.players.find((p) => p.id !== ladyHolder)!;
    state = step(
      state,
      ladyHolder,
      { type: 'USE_LADY_OF_LAKE', targetPlayerId: inspectTarget.id },
      rng,
    );

    expect(state.phase).toBe('TEAM_PROPOSAL');
    expect(state.ladyHolderId).toBe(inspectTarget.id);
    const ladyView = avalonModule.projectViewForPlayer(state, ladyHolder);
    expect(ladyView.myLadyChecks).toHaveLength(1);
    expect(ladyView.myLadyChecks[0].alignment).toBe(inspectTarget.alignment);
    expect(avalonModule.projectViewForPlayer(state, inspectTarget.id).myLadyChecks).toHaveLength(0);
  });
});
