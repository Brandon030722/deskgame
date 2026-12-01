import { describe, expect, it } from 'vitest';
import type { AvalonCommand } from '@deskgame/shared';
import { DeterministicRNG } from '../../../engine/index.js';
import { avalonModule } from '../module.js';
import type { AvalonFullState } from '../state.js';

function makePlayers(count: number) {
  return Array.from({ length: count }, (_, i) => ({
    id: `p${i + 1}`,
    name: `玩家${i + 1}`,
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

describe('Avalon Core Engine & Anti-Cheat Privacy Gate', () => {
  it('sets up 5 to 10 players accurately and rejects out-of-range player counts', () => {
    expect(() =>
      avalonModule.setupGame(makePlayers(4), {}, new DeterministicRNG(1)),
    ).toThrow();
    expect(() =>
      avalonModule.setupGame(makePlayers(11), {}, new DeterministicRNG(1)),
    ).toThrow();

    const s5 = avalonModule.setupGame(makePlayers(5), {}, new DeterministicRNG(101));
    expect(s5.players).toHaveLength(5);
    expect(s5.players.filter((p) => p.alignment === 'GOOD')).toHaveLength(3);
    expect(s5.players.filter((p) => p.alignment === 'EVIL')).toHaveLength(2);
    expect(s5.quests.map((q) => q.requiredTeamSize)).toEqual([2, 3, 2, 3, 3]);
    expect(s5.quests[3].requiresTwoFails).toBe(false);

    const s7 = avalonModule.setupGame(makePlayers(7), {}, new DeterministicRNG(202));
    expect(s7.players).toHaveLength(7);
    expect(s7.players.filter((p) => p.alignment === 'GOOD')).toHaveLength(4);
    expect(s7.players.filter((p) => p.alignment === 'EVIL')).toHaveLength(3);
    expect(s7.quests.map((q) => q.requiredTeamSize)).toEqual([2, 3, 3, 4, 4]);
    expect(s7.quests[3].requiresTwoFails).toBe(true);
  });

  it('enforces Good forced-Success, out-of-turn rejection, and strict view isolation', () => {
    const rng = new DeterministicRNG(77);
    let state = avalonModule.setupGame(makePlayers(5), {}, rng);

    const merlin = state.players.find((p) => p.role === 'merlin')!;
    const evilPlayers = state.players.filter((p) => p.alignment === 'EVIL');
    const loyal = state.players.find((p) => p.role === 'loyal_servant')!;

    // Night vision check
    const merlinView = avalonModule.projectViewForPlayer(state, merlin.id);
    expect(merlinView.myVision.map((v) => v.playerId).sort()).toEqual(
      evilPlayers.map((e) => e.id).sort(),
    );
    const loyalView = avalonModule.projectViewForPlayer(state, loyal.id);
    expect(loyalView.myVision).toHaveLength(0);

    // Anti-cheat: Merlin view must NOT leak loyal servant's role or assassin designation
    expect(merlinView.players.every((p) => p.playerId === merlin.id || p.revealedRole === null)).toBe(true);
    expect(merlinView.players.every((p) => !p.isDesignatedAssassin)).toBe(true);

    const specView = avalonModule.projectViewForSpectator(state);
    expect(specView.myRole).toBeNull();
    expect(specView.myVision).toHaveLength(0);
    expect(specView.players.every((p) => p.revealedRole === null)).toBe(true);

    // Out-of-turn team proposal blocked
    const nonLeader = state.players[(state.leaderIndex + 1) % 5];
    expect(
      avalonModule.validateCommand(state, nonLeader.id, {
        type: 'PROPOSE_TEAM',
        teamIds: [merlin.id, loyal.id],
      }).valid,
    ).toBe(false);

    // Leader proposes team including Good loyal servant
    const leaderId = state.players[state.leaderIndex].id;
    state = step(state, leaderId, { type: 'PROPOSE_TEAM', teamIds: [merlin.id, loyal.id] }, rng);

    for (const p of state.players) {
      state = step(state, p.id, { type: 'VOTE_TEAM', vote: 'APPROVE' }, rng);
    }
    expect(state.phase).toBe('QUEST_EXECUTION');

    // Good player trying to submit FAIL must be blocked!
    const badSubmit = avalonModule.validateCommand(state, loyal.id, {
      type: 'SUBMIT_QUEST_CARD',
      result: 'FAIL',
    });
    expect(badSubmit.valid).toBe(false);
  });

  it('triggers EVIL immediate victory after 5 consecutive vote rejections', () => {
    const rng = new DeterministicRNG(15);
    let state = avalonModule.setupGame(makePlayers(5), {}, rng);

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const leaderId = state.players[state.leaderIndex].id;
      state = step(
        state,
        leaderId,
        { type: 'PROPOSE_TEAM', teamIds: [state.players[0].id, state.players[1].id] },
        rng,
      );
      for (const p of state.players) {
        state = step(state, p.id, { type: 'VOTE_TEAM', vote: 'REJECT' }, rng);
      }
    }

    expect(state.phase).toBe('FINISHED');
    expect(state.winnerAlignment).toBe('EVIL');
    expect(state.winReason).toBe('FIVE_REJECTIONS');
    const summary = avalonModule.extractMatchResult!(state);
    expect(summary?.winnerIds.length).toBe(2);
  });

  it('requires 2 fails on Quest 4 in 7-player matches and resolves Merlin assassination', () => {
    const rng = new DeterministicRNG(888);
    let state = avalonModule.setupGame(makePlayers(7), {}, rng);
    const evilOne = state.players.find((p) => p.alignment === 'EVIL')!;
    const goodPlayers = state.players.filter((p) => p.alignment === 'GOOD');
    const merlin = state.players.find((p) => p.role === 'merlin')!;

    // Pass Quests 1, 2, 3 cleanly using Good players
    for (let q = 0; q < 3; q += 1) {
      const need = state.quests[q].requiredTeamSize;
      const leaderId = state.players[state.leaderIndex].id;
      const teamIds = goodPlayers.slice(0, need).map((p) => p.id);
      state = step(state, leaderId, { type: 'PROPOSE_TEAM', teamIds }, rng);
      for (const p of state.players) {
        state = step(state, p.id, { type: 'VOTE_TEAM', vote: 'APPROVE' }, rng);
      }
      for (const id of teamIds) {
        state = step(state, id, { type: 'SUBMIT_QUEST_CARD', result: 'SUCCESS' }, rng);
      }
    }

    // Should now be in ASSASSINATE_MERLIN!
    expect(state.phase).toBe('ASSASSINATE_MERLIN');
    expect(state.pendingInteraction.expectedActors).toEqual([state.assassinPlayerId]);

    // Assassin snipes Merlin -> Evil steals victory!
    state = step(state, state.assassinPlayerId, { type: 'ASSASSINATE', targetPlayerId: merlin.id }, rng);
    expect(state.phase).toBe('FINISHED');
    expect(state.winnerAlignment).toBe('EVIL');
    expect(state.winReason).toBe('MERLIN_ASSASSINATED');

    // Now test Quest 4 two-fails rule in a fresh 7p match where Quest 4 has exactly 1 fail
    const rng2 = new DeterministicRNG(999);
    let s7 = avalonModule.setupGame(makePlayers(7), {}, rng2);
    const s7Evil = s7.players.find((p) => p.alignment === 'EVIL')!;
    const s7Good = s7.players.filter((p) => p.alignment === 'GOOD');

    for (let q = 0; q < 4; q += 1) {
      const need = s7.quests[q].requiredTeamSize;
      const leaderId = s7.players[s7.leaderIndex].id;
      const teamIds =
        q === 3
          ? [s7Evil.id, ...s7Good.slice(0, need - 1).map((p) => p.id)]
          : q === 2
            ? [s7Evil.id, ...s7Good.slice(0, need - 1).map((p) => p.id)]
            : s7Good.slice(0, need).map((p) => p.id);
      s7 = step(s7, leaderId, { type: 'PROPOSE_TEAM', teamIds }, rng2);
      for (const p of s7.players) {
        s7 = step(s7, p.id, { type: 'VOTE_TEAM', vote: 'APPROVE' }, rng2);
      }
      for (const id of teamIds) {
        const result = id === s7Evil.id ? 'FAIL' : 'SUCCESS';
        s7 = step(s7, id, { type: 'SUBMIT_QUEST_CARD', result }, rng2);
      }
    }

    // Quest 3 failed (1 fail), Quest 4 SUCCEEDED despite 1 fail because 7p requires 2 fails!
    expect(s7.quests[2].status).toBe('FAILED');
    expect(s7.quests[3].status).toBe('SUCCEEDED');
    expect(s7.quests[3].failCount).toBe(1);
    expect(s7.phase).toBe('ASSASSINATE_MERLIN');

    // Non-Merlin assassination -> GOOD wins!
    const innocentTarget = s7Good.find((p) => p.role !== 'merlin')!;
    s7 = step(s7, s7.assassinPlayerId, { type: 'ASSASSINATE', targetPlayerId: innocentTarget.id }, rng2);
    expect(s7.phase).toBe('FINISHED');
    expect(s7.winnerAlignment).toBe('GOOD');
    expect(s7.winReason).toBe('THREE_QUESTS_SUCCEEDED');
  });
});
