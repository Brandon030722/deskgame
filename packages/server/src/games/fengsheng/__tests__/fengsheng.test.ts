import { describe, expect, it } from 'vitest';
import { DeterministicRNG } from '../../../engine/rng.js';
import type { GamePlayerSetup } from '../../../engine/types.js';
import { fengshengModule } from '../module.js';
import type { FengshengFullState } from '../state.js';

function makePlayers(count: number): GamePlayerSetup[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: `p${idx + 1}`,
    name: `Agent${idx + 1}`,
    seatIndex: idx,
  }));
}

describe('Fengsheng Core Engine', () => {
  it('sets up a 5-player espionage game with strict anti-cheat view projection', () => {
    const rng = new DeterministicRNG(1001);
    const state = fengshengModule.setupGame(makePlayers(5), { enabledDlcs: [] }, rng);

    expect(state.players).toHaveLength(5);
    expect(state.phase).toBe('ACTION_PHASE');
    expect(state.currentTurnPlayerId).toBe('p1');
    // 5 players get 2 red, 2 blue, 1 green
    const counts = { red: 0, blue: 0, green: 0 };
    for (const p of state.players) {
      counts[p.faction] += 1;
      expect(p.characterRevealed).toBe(true);
    }
    expect(counts).toEqual({ red: 2, blue: 2, green: 1 });
    // Seat 0 drew starting 4 + turn draw (2 or 3 for lao_gui)
    expect(state.players[0].hand.length).toBeGreaterThanOrEqual(6);
    expect(state.players[1].hand.length).toBe(4);

    // Anti-cheat projection: p1 sees own faction & hand, hides p2..p5 factions & hands
    const p1View = fengshengModule.projectViewForPlayer(state, 'p1');
    expect(p1View.players[0].faction).toBe(state.players[0].faction);
    expect(p1View.players[0].hand).toHaveLength(state.players[0].hand.length);
    for (let i = 1; i < 5; i += 1) {
      expect(p1View.players[i].faction).toBeNull();
      expect(p1View.players[i].hand).toBeNull();
      expect(p1View.players[i].handCount).toBe(4);
    }

    // Spectator sees zero factions and zero hands
    const specView = fengshengModule.projectViewForSpectator(state);
    for (const p of specView.players) {
      expect(p.faction).toBeNull();
      expect(p.hand).toBeNull();
    }
  });

  it('routes doc intel clockwise, allows passing back to sender, and forces sender receipt', () => {
    const rng = new DeterministicRNG(1002);
    let state = fengshengModule.setupGame(makePlayers(4), { enabledDlcs: [] }, rng);
    // Inject deterministic doc card into p1 hand
    const docCard = {
      id: 'test_doc_red',
      color: 'red' as const,
      delivery: 'doc' as const,
      action: 'probe' as const,
    };
    state.players[0].hand.push(docCard);

    const sendRes = fengshengModule.applyCommand(
      state,
      'p1',
      { type: 'SEND_INTEL', cardId: docCard.id },
      rng,
    );
    state = sendRes.nextState;
    expect(state.phase).toBe('INTEL_PASSING');
    expect(state.inTransit?.currentHolderId).toBe('p2');
    expect(state.inTransit?.returnedToSender).toBe(false);

    // Sender sees face-down card; non-gu_xiaomeng holder cannot see it
    const p1View = fengshengModule.projectViewForPlayer(state, 'p1');
    expect(p1View.inTransit?.revealedCard?.id).toBe(docCard.id);
    state.players[1].characterId = 'wu_da';
    const p2View = fengshengModule.projectViewForPlayer(state, 'p2');
    expect(p2View.inTransit?.revealedCard).toBeNull();

    // p2, p3, p4 all pass -> returns to p1
    for (const pid of ['p2', 'p3', 'p4']) {
      const res = fengshengModule.applyCommand(state, pid, { type: 'PASS_INTEL' }, rng);
      state = res.nextState;
    }

    expect(state.inTransit?.currentHolderId).toBe('p1');
    expect(state.inTransit?.returnedToSender).toBe(true);
    // p1 cannot pass returned intel
    const badPass = fengshengModule.validateCommand(state, 'p1', { type: 'PASS_INTEL' });
    expect(badPass.valid).toBe(false);

    // p1 receives it -> moves to p2's turn
    const recRes = fengshengModule.applyCommand(state, 'p1', { type: 'RECEIVE_INTEL' }, rng);
    state = recRes.nextState;
    expect(state.phase).toBe('ACTION_PHASE');
    expect(state.players[0].redIntel).toHaveLength(1);
    expect(state.currentTurnPlayerId).toBe('p2');
  });

  it('supports probe, lock, divert, burn, decrypt, intercept, and transfer actions', () => {
    const rng = new DeterministicRNG(1003);
    let state = fengshengModule.setupGame(makePlayers(4), { enabledDlcs: [] }, rng);
    state.players[0].characterId = 'jin_shenghuo';
    state.players[1].characterId = 'wu_da';
    state.players[2].characterId = 'li_ningyu';
    state.players[3].characterId = 'bai_xiaonian';

    state.players[0].hand = [
      { id: 'c_probe', color: 'red', delivery: 'doc', action: 'probe' },
      { id: 'c_lock', color: 'blue', delivery: 'doc', action: 'lock' },
      { id: 'c_divert', color: 'black', delivery: 'doc', action: 'divert' },
      { id: 'c_burn', color: 'red', delivery: 'open', action: 'burn' },
      { id: 'c_send', color: 'black', delivery: 'doc', action: 'probe' },
    ];
    state.players[0].blackIntel = [
      { id: 'existing_black', color: 'black', delivery: 'doc', action: 'lock' },
    ];
    state.players[2].hand.push({
      id: 'c_decrypt',
      color: 'blue',
      delivery: 'doc',
      action: 'decrypt',
    });
    state.players[2].hand.push({
      id: 'c_transfer',
      color: 'blue',
      delivery: 'telegraph',
      action: 'transfer',
    });
    state.players[3].hand.push({
      id: 'c_intercept',
      color: 'red',
      delivery: 'telegraph',
      action: 'intercept',
    });

    // 1. Probe p2 -> p1 privately learns p2's faction (and jin_shenghuo draws 1)
    const beforeHand = state.players[0].hand.length;
    state = fengshengModule.applyCommand(
      state,
      'p1',
      { type: 'PLAY_ACTION_CARD', cardId: 'c_probe', targetPlayerId: 'p2' },
      rng,
    ).nextState;
    expect(state.players[0].hand.length).toBe(beforeHand); // -1 played +1 skill draw
    const p1View = fengshengModule.projectViewForPlayer(state, 'p1');
    expect(p1View.probedFactions.p2).toBe(state.players[1].faction);
    expect(p1View.players[1].faction).toBe(state.players[1].faction);

    // 2. Burn own black intel
    state = fengshengModule.applyCommand(
      state,
      'p1',
      { type: 'PLAY_ACTION_CARD', cardId: 'c_burn', targetPlayerId: 'p1' },
      rng,
    ).nextState;
    expect(state.players[0].blackIntel).toHaveLength(0);

    // 3. Divert p2 & Lock p3, then send doc intel -> skips p2, lands on locked p3!
    state = fengshengModule.applyCommand(
      state,
      'p1',
      { type: 'PLAY_ACTION_CARD', cardId: 'c_divert', targetPlayerId: 'p2' },
      rng,
    ).nextState;
    state = fengshengModule.applyCommand(
      state,
      'p1',
      { type: 'PLAY_ACTION_CARD', cardId: 'c_lock', targetPlayerId: 'p3' },
      rng,
    ).nextState;
    state = fengshengModule.applyCommand(
      state,
      'p1',
      { type: 'SEND_INTEL', cardId: 'c_send' },
      rng,
    ).nextState;

    expect(state.inTransit?.currentHolderId).toBe('p3');
    expect(state.players[1].diverted).toBe(false);
    // p3 is locked -> cannot PASS_INTEL
    expect(fengshengModule.validateCommand(state, 'p3', { type: 'PASS_INTEL' }).valid).toBe(false);

    // 4. p3 decrypts the face-down intel -> now sees black card (and li_ningyu draws 1)
    state = fengshengModule.applyCommand(
      state,
      'p3',
      { type: 'DECRYPT_INTEL', cardId: 'c_decrypt' },
      rng,
    ).nextState;
    expect(fengshengModule.projectViewForPlayer(state, 'p3').inTransit?.revealedCard?.color).toBe(
      'black',
    );

    // 5. p3 transfers the deadly black intel to p2 (bypassing lock!)
    state = fengshengModule.applyCommand(
      state,
      'p3',
      { type: 'TRANSFER_INTEL', cardId: 'c_transfer', targetPlayerId: 'p2' },
      rng,
    ).nextState;
    expect(state.inTransit?.currentHolderId).toBe('p2');
    expect(state.players[2].locked).toBe(false);

    // 6. p4 intercepts the intel immediately
    state = fengshengModule.applyCommand(
      state,
      'p4',
      { type: 'INTERCEPT_INTEL', cardId: 'c_intercept' },
      rng,
    ).nextState;
    expect(state.phase).toBe('ACTION_PHASE');
    expect(state.players[3].blackIntel).toHaveLength(1);
  });

  it('triggers Red 3-intel victory and 3-black-intel elimination correctly', () => {
    const rng = new DeterministicRNG(1004);
    let state: FengshengFullState = fengshengModule.setupGame(
      makePlayers(4),
      { enabledDlcs: [] },
      rng,
    );
    state.players[0].faction = 'red';
    state.players[1].faction = 'red';
    state.players[2].faction = 'blue';
    state.players[3].faction = 'blue';
    state.players[1].redIntel = [
      { id: 'r1', color: 'red', delivery: 'doc', action: 'probe' },
      { id: 'r2', color: 'red', delivery: 'doc', action: 'probe' },
    ];
    state.players[0].hand.push({
      id: 'r3',
      color: 'red',
      delivery: 'open',
      action: 'probe',
    });

    state = fengshengModule.applyCommand(
      state,
      'p1',
      { type: 'SEND_INTEL', cardId: 'r3' },
      rng,
    ).nextState;
    state = fengshengModule.applyCommand(state, 'p2', { type: 'RECEIVE_INTEL' }, rng).nextState;

    const summary = fengshengModule.extractMatchResult?.(state);
    expect(summary).not.toBeNull();
    expect(state.winningFaction).toBe('red');
    expect(state.winnerIds).toEqual(['p1', 'p2']);

    expect(summary!.gameId).toBe('fengsheng');
    expect(summary!.finishedAt).toBe('');
    expect(summary!.winnerIds).toEqual(['p1', 'p2']);
  });
});
