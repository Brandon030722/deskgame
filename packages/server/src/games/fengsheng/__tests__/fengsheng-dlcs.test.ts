import { describe, expect, it } from 'vitest';
import { DeterministicRNG } from '../../../engine/rng.js';
import type { GamePlayerSetup } from '../../../engine/types.js';
import { fengshengModule } from '../module.js';

function makePlayers(count: number): GamePlayerSetup[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: `p${idx + 1}`,
    name: `Agent${idx + 1}`,
    seatIndex: idx,
  }));
}

describe('Fengsheng DLC Expansions', () => {
  it('urgent_telegraph DLC adds 6 extra cards and awards sender +2 cards on lethal elimination', () => {
    const rng = new DeterministicRNG(2001);
    let state = fengshengModule.setupGame(
      makePlayers(5),
      { enabledDlcs: ['urgent_telegraph'] },
      rng,
    );
    // 78 cards total - (5 * 4 dealt + 2 or 3 first-turn draw) >= 55
    expect(state.drawPile.length).toBeGreaterThanOrEqual(55);

    state.players[1].characterId = 'wu_da'; // death limit 3
    state.players[1].blackIntel = [
      { id: 'b1', color: 'black', delivery: 'doc', action: 'lock' },
      { id: 'b2', color: 'black', delivery: 'doc', action: 'lock' },
    ];
    state.players[0].hand.push({
      id: 'lethal_tele',
      color: 'black',
      delivery: 'telegraph',
      action: 'lock',
    });

    const p1HandBefore = state.players[0].hand.length;
    state = fengshengModule.applyCommand(
      state,
      'p1',
      { type: 'SEND_INTEL', cardId: 'lethal_tele', targetPlayerId: 'p2' },
      rng,
    ).nextState;
    state = fengshengModule.applyCommand(state, 'p2', { type: 'RECEIVE_INTEL' }, rng).nextState;

    expect(state.players[1].alive).toBe(false);
    expect(state.eliminatedCount).toBe(1);
    // p1 spent 1 card and gained +2 bounty cards = +1 net!
    expect(state.players[0].hand.length).toBe(p1HandBefore + 1);
  });

  it('secret_character DLC hides characters until REVEAL_CHARACTER is triggered', () => {
    const rng = new DeterministicRNG(2002);
    let state = fengshengModule.setupGame(
      makePlayers(4),
      { enabledDlcs: ['secret_character'] },
      rng,
    );

    for (const p of state.players) {
      expect(p.characterRevealed).toBe(false);
    }

    // p2 cannot see p1's character before reveal
    const p2ViewBefore = fengshengModule.projectViewForPlayer(state, 'p2');
    expect(p2ViewBefore.players[0].characterId).toBeNull();
    // p1 can always see their own character
    const p1ViewBefore = fengshengModule.projectViewForPlayer(state, 'p1');
    expect(p1ViewBefore.players[0].characterId).toBe(state.players[0].characterId);
    expect(p1ViewBefore.availableActions?.canRevealCharacter).toBe(true);

    // p1 reveals character
    state = fengshengModule.applyCommand(state, 'p1', { type: 'REVEAL_CHARACTER' }, rng).nextState;
    expect(state.players[0].characterRevealed).toBe(true);
    const p2ViewAfter = fengshengModule.projectViewForPlayer(state, 'p2');
    expect(p2ViewAfter.players[0].characterId).toBe(state.players[0].characterId);
  });

  it('double_agent DLC enables Green Lone Wolf in 4-player matches and awards survival victory at 2 deaths', () => {
    const rng = new DeterministicRNG(2003);
    let state = fengshengModule.setupGame(
      makePlayers(4),
      { enabledDlcs: ['double_agent'] },
      rng,
    );

    const factions = state.players.map((p) => p.faction).sort();
    expect(factions).toEqual(['blue', 'green', 'red', 'red']);

    // Set deterministic factions & force 2 deaths while green stays alive
    state.players[0].faction = 'red';
    state.players[1].faction = 'red';
    state.players[2].faction = 'blue';
    state.players[3].faction = 'green';
    state.players[2].characterId = 'wu_da';
    state.players[2].blackIntel = [
      { id: 'xb1', color: 'black', delivery: 'doc', action: 'lock' },
      { id: 'xb2', color: 'black', delivery: 'doc', action: 'lock' },
    ];
    state.eliminatedCount = 1; // 1 already dead
    state.players[1].alive = false;

    state.players[0].hand.push({
      id: 'kill_p3',
      color: 'black',
      delivery: 'telegraph',
      action: 'lock',
    });

    state = fengshengModule.applyCommand(
      state,
      'p1',
      { type: 'SEND_INTEL', cardId: 'kill_p3', targetPlayerId: 'p3' },
      rng,
    ).nextState;
    state = fengshengModule.applyCommand(state, 'p3', { type: 'RECEIVE_INTEL' }, rng).nextState;

    expect(fengshengModule.extractMatchResult?.(state)).not.toBeNull();
    expect(state.winningFaction).toBe('green');
    expect(state.winnerIds).toEqual(['p4']);
  });
});
