import { describe, expect, it } from 'vitest';
import { createStandardUnoDeck, type UnoCard, type UnoCommand, type UnoPlayerView } from '@deskgame/shared';
import { DeterministicRNG } from '../../../engine/rng.js';
import { unoModule } from '../module.js';
import type { UnoFullState } from '../state.js';

function makeCard(
  id: string,
  color: UnoCard['color'],
  kind: UnoCard['kind'],
  value?: number,
): UnoCard {
  const points = kind === 'number' ? (value ?? 0) : color === 'wild' ? 50 : 20;
  return { id, color, kind, value, points };
}

function createDeterministicMatch(
  playerCount = 4,
  enabledDlcs: string[] = [],
  seed = 1001,
): { state: UnoFullState; rng: DeterministicRNG } {
  const rng = new DeterministicRNG(seed);
  const players = Array.from({ length: playerCount }, (_, idx) => ({
    id: `p${idx + 1}`,
    name: `玩家${idx + 1}`,
    seatIndex: idx,
  }));
  const state = unoModule.setupGame(players, { enabledDlcs }, rng);
  return { state, rng };
}

function exec(state: UnoFullState, actorId: string, cmd: UnoCommand, rng: DeterministicRNG) {
  const validation = unoModule.validateCommand(state, actorId, cmd);
  expect(
    validation.valid,
    validation.valid ? '' : `Expected valid for ${cmd.type}, got ${validation.errorCode}: ${validation.errorMessage}`,
  ).toBe(true);
  return unoModule.applyCommand(state, actorId, cmd, rng);
}

describe('UNO Core Rules Engine', () => {
  it('builds the exact official 108-card deck and deals 7 cards per player', () => {
    const deck = createStandardUnoDeck();
    expect(deck).toHaveLength(108);
    expect(deck.filter((c) => c.color === 'wild' && c.kind === 'wild')).toHaveLength(4);
    expect(deck.filter((c) => c.color === 'wild' && c.kind === 'wild_draw_four')).toHaveLength(4);
    expect(deck.filter((c) => c.kind === 'number' && c.value === 0)).toHaveLength(4);
    expect(deck.filter((c) => c.kind === 'draw_two')).toHaveLength(8);
    expect(deck.filter((c) => c.kind === 'skip')).toHaveLength(8);
    expect(deck.filter((c) => c.kind === 'reverse')).toHaveLength(8);

    const { state } = createDeterministicMatch(4, []);
    expect(state.players).toHaveLength(4);
    for (const p of state.players) {
      expect(p.hand).toHaveLength(7);
    }
    expect(state.discardPile.length).toBeGreaterThanOrEqual(1);
    const totalCards =
      state.drawPile.length +
      state.discardPile.length +
      state.players.reduce((s, p) => s + p.hand.length, 0);
    expect(totalCards).toBe(108);
  });

  it('enforces anti-cheat projection (hides opponents hands and spectator hands)', () => {
    const { state } = createDeterministicMatch(3, []);
    const p1View = unoModule.projectViewForPlayer(state, 'p1') as UnoPlayerView;
    const p2View = unoModule.projectViewForPlayer(state, 'p2') as UnoPlayerView;
    const specView = unoModule.projectViewForSpectator(state) as UnoPlayerView;

    const p1Self = p1View.players.find((p) => p.playerId === 'p1')!;
    const p1Opp = p1View.players.find((p) => p.playerId === 'p2')!;
    const p2Self = p2View.players.find((p) => p.playerId === 'p2')!;

    expect(p1Self.hand).toHaveLength(7);
    expect(p1Opp.hand).toBeNull();
    expect(p2Self.hand).toHaveLength(7);
    expect(p1Self.hand!.map((c) => c.id)).not.toEqual(p2Self.hand!.map((c) => c.id));
    expect(specView.availableActions).toBeNull();
    for (const seat of specView.players) {
      expect(seat.handCount).toBe(7);
      expect(seat.hand).toBeNull();
    }
  });

  it('treats Reverse as Skip in 2-player official rules', () => {
    const { state, rng } = createDeterministicMatch(2, []);
    state.currentTurnPlayerId = 'p1';
    state.activeColor = 'red';
    state.discardPile = [makeCard('top', 'red', 'number', 5)];
    state.players[0].hand = [
      makeCard('r_rev', 'red', 'reverse'),
      makeCard('b_2', 'blue', 'number', 2),
    ];
    state.players[1].hand = [
      makeCard('r_9', 'red', 'number', 9),
      makeCard('g_3', 'green', 'number', 3),
    ];

    const res = exec(state, 'p1', { type: 'PLAY_CARD', cardId: 'r_rev', declareUno: true }, rng);
    expect(res.nextState.currentTurnPlayerId).toBe('p1');
    expect(res.nextState.players[0].saidUno).toBe(true);
    expect(res.nextState.players[0].unoVulnerable).toBe(false);
  });

  it('supports voluntary draw -> DRAWN_PLAY_OR_PASS -> PLAY_DRAWN_CARD or PASS_AFTER_DRAW', () => {
    const { state, rng } = createDeterministicMatch(3, []);
    state.currentTurnPlayerId = 'p1';
    state.activeColor = 'blue';
    state.discardPile = [makeCard('top', 'blue', 'number', 4)];
    state.players[0].hand = [makeCard('r_1', 'red', 'number', 1), makeCard('g_2', 'green', 'number', 2)];
    state.drawPile = [makeCard('drawn_b7', 'blue', 'number', 7), makeCard('rest', 'yellow', 'number', 3)];

    const drawnRes = exec(state, 'p1', { type: 'DRAW_CARD' }, rng);
    expect(drawnRes.nextState.phase).toBe('DRAWN_PLAY_OR_PASS');
    expect(drawnRes.nextState.drawnCardId).toBe('drawn_b7');

    const playDrawn = exec(drawnRes.nextState, 'p1', { type: 'PLAY_DRAWN_CARD' }, rng);
    expect(playDrawn.nextState.phase).toBe('PLAY_TURN');
    expect(playDrawn.nextState.currentTurnPlayerId).toBe('p2');
    expect(playDrawn.nextState.discardPile[playDrawn.nextState.discardPile.length - 1].id).toBe('drawn_b7');

    const passDrawn = exec(drawnRes.nextState, 'p1', { type: 'PASS_AFTER_DRAW' }, rng);
    expect(passDrawn.nextState.phase).toBe('PLAY_TURN');
    expect(passDrawn.nextState.currentTurnPlayerId).toBe('p2');
    expect(passDrawn.nextState.players[0].hand).toHaveLength(3);
  });

  it('handles CALL_UNO and CATCH_UNO (+2 penalty when forgetting UNO)', () => {
    const { state, rng } = createDeterministicMatch(3, []);
    state.currentTurnPlayerId = 'p1';
    state.activeColor = 'green';
    state.discardPile = [makeCard('top', 'green', 'number', 6)];
    state.players[0].hand = [
      makeCard('g_1', 'green', 'number', 1),
      makeCard('y_8', 'yellow', 'number', 8),
    ];

    const afterPlay = exec(state, 'p1', { type: 'PLAY_CARD', cardId: 'g_1' }, rng);
    expect(afterPlay.nextState.players[0].hand).toHaveLength(1);
    expect(afterPlay.nextState.players[0].unoVulnerable).toBe(true);

    const caught = exec(
      afterPlay.nextState,
      'p2',
      { type: 'CATCH_UNO', targetPlayerId: 'p1' },
      rng,
    );
    expect(caught.nextState.players[0].hand).toHaveLength(3);
    expect(caught.nextState.players[0].unoVulnerable).toBe(false);

    const called = exec(afterPlay.nextState, 'p1', { type: 'CALL_UNO' }, rng);
    expect(called.nextState.players[0].saidUno).toBe(true);
    expect(called.nextState.players[0].unoVulnerable).toBe(false);
  });

  it('resolves official Wild +4 challenge (guilty offender draws 4 vs failed challenger draws 6)', () => {
    const { state: s1, rng: rng1 } = createDeterministicMatch(3, [], 2001);
    s1.currentTurnPlayerId = 'p1';
    s1.activeColor = 'red';
    s1.discardPile = [makeCard('top', 'red', 'number', 3)];
    s1.players[0].hand = [
      makeCard('w4', 'wild', 'wild_draw_four'),
      makeCard('r_9', 'red', 'number', 9),
      makeCard('b_1', 'blue', 'number', 1),
    ];
    const afterBluff = exec(
      s1,
      'p1',
      { type: 'PLAY_CARD', cardId: 'w4', chosenColor: 'blue' },
      rng1,
    );
    expect(afterBluff.nextState.phase).toBe('PENALTY_RESPONSE');
    expect(afterBluff.nextState.wild4Challenge?.wasBluffing).toBe(true);

    const guiltyRes = exec(afterBluff.nextState, 'p2', { type: 'CHALLENGE_WILD4' }, rng1);
    expect(guiltyRes.nextState.phase).toBe('PLAY_TURN');
    expect(guiltyRes.nextState.currentTurnPlayerId).toBe('p2');
    expect(guiltyRes.nextState.players[0].hand).toHaveLength(6);

    const { state: s2, rng: rng2 } = createDeterministicMatch(3, [], 2002);
    s2.currentTurnPlayerId = 'p1';
    s2.activeColor = 'red';
    s2.discardPile = [makeCard('top', 'red', 'number', 3)];
    s2.players[0].hand = [
      makeCard('w4', 'wild', 'wild_draw_four'),
      makeCard('b_9', 'blue', 'number', 9),
      makeCard('g_1', 'green', 'number', 1),
    ];
    const afterLegal = exec(
      s2,
      'p1',
      { type: 'PLAY_CARD', cardId: 'w4', chosenColor: 'yellow' },
      rng2,
    );
    const innocentRes = exec(afterLegal.nextState, 'p2', { type: 'CHALLENGE_WILD4' }, rng2);
    expect(innocentRes.nextState.phase).toBe('PLAY_TURN');
    expect(innocentRes.nextState.currentTurnPlayerId).toBe('p3');
    expect(innocentRes.nextState.players[1].hand).toHaveLength(13);
  });

  it('completes a full simulated match cleanly and extracts official points', () => {
    const { state: initialState, rng } = createDeterministicMatch(4, ['stacking'], 4242);
    let state = initialState;

    for (let step = 0; step < 600 && state.phase !== 'FINISHED'; step += 1) {
      const actorId = state.currentTurnPlayerId;
      const view = unoModule.projectViewForPlayer(state, actorId) as UnoPlayerView;
      const a = view.availableActions!;
      const myHand = view.players.find((p) => p.playerId === actorId)!.hand!;
      let cmd: UnoCommand;

      if (view.phase === 'DRAWN_PLAY_OR_PASS') {
        if (a.canPlayDrawnCard && view.drawnCardId) {
          const card = myHand.find((c) => c.id === view.drawnCardId)!;
          cmd = {
            type: 'PLAY_DRAWN_CARD',
            ...(card.color === 'wild' ? { chosenColor: 'red' } : {}),
            declareUno: myHand.length === 2,
          };
        } else {
          cmd = { type: 'PASS_AFTER_DRAW' };
        }
      } else if (view.phase === 'PENALTY_RESPONSE') {
        if (a.stackableCardIds.length > 0) {
          const card = myHand.find((c) => c.id === a.stackableCardIds[0])!;
          cmd = {
            type: 'PLAY_CARD',
            cardId: card.id,
            ...(card.color === 'wild' ? { chosenColor: 'blue' } : {}),
            declareUno: myHand.length === 2,
          };
        } else {
          cmd = { type: 'ACCEPT_PENALTY' };
        }
      } else if (a.playableCardIds.length > 0) {
        const card = myHand.find((c) => c.id === a.playableCardIds[0])!;
        cmd = {
          type: 'PLAY_CARD',
          cardId: card.id,
          ...(card.color === 'wild' ? { chosenColor: 'green' } : {}),
          declareUno: myHand.length === 2,
        };
      } else {
        cmd = { type: 'DRAW_CARD' };
      }

      const res = exec(state, actorId, cmd, rng);
      state = res.nextState;
    }

    expect(state.phase).toBe('FINISHED');
    const result = unoModule.extractMatchResult!(state);
    expect(result).not.toBeNull();
    expect(result!.winnerIds).toHaveLength(1);
    const winnerRank = result!.rankings.find((r) => r.playerId === result!.winnerIds[0]);
    expect(winnerRank?.score).toBeGreaterThan(0);
  });
});
