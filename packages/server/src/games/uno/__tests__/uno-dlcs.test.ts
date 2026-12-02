import { describe, expect, it } from 'vitest';
import type { UnoCard, UnoCommand, UnoPlayerView } from '@deskgame/shared';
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

function makeMatch(
  enabledDlcs: string[],
  playerCount = 4,
  seed = 9001,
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
  const v = unoModule.validateCommand(state, actorId, cmd);
  expect(v.valid, v.valid ? '' : `${cmd.type} failed: ${v.errorMessage}`).toBe(true);
  return unoModule.applyCommand(state, actorId, cmd, rng).nextState;
}

describe('UNO 4 Party DLCs', () => {
  it('DLC 1 (stacking): stacks +2 -> +2 -> +4 into a +8 penalty chain', () => {
    const { state, rng } = makeMatch(['stacking'], 4, 9011);
    state.currentTurnPlayerId = 'p1';
    state.activeColor = 'red';
    state.discardPile = [makeCard('top', 'red', 'number', 2)];
    state.players[0].hand = [makeCard('r_p2', 'red', 'draw_two'), makeCard('g_1', 'green', 'number', 1)];
    state.players[1].hand = [makeCard('b_p2', 'blue', 'draw_two'), makeCard('g_2', 'green', 'number', 2)];
    state.players[2].hand = [makeCard('w_p4', 'wild', 'wild_draw_four'), makeCard('g_3', 'green', 'number', 3)];
    state.players[3].hand = [makeCard('y_9', 'yellow', 'number', 9), makeCard('y_8', 'yellow', 'number', 8)];

    const s1 = exec(state, 'p1', { type: 'PLAY_CARD', cardId: 'r_p2', declareUno: true }, rng);
    expect(s1.pendingDrawCount).toBe(2);
    expect(s1.currentTurnPlayerId).toBe('p2');

    const s2 = exec(s1, 'p2', { type: 'PLAY_CARD', cardId: 'b_p2', declareUno: true }, rng);
    expect(s2.pendingDrawCount).toBe(4);
    expect(s2.currentTurnPlayerId).toBe('p3');

    const s3 = exec(
      s2,
      'p3',
      { type: 'PLAY_CARD', cardId: 'w_p4', chosenColor: 'yellow', declareUno: true },
      rng,
    );
    expect(s3.pendingDrawCount).toBe(8);
    expect(s3.currentTurnPlayerId).toBe('p4');

    const s4 = exec(s3, 'p4', { type: 'ACCEPT_PENALTY' }, rng);
    expect(s4.players[3].hand).toHaveLength(10);
    expect(s4.pendingDrawCount).toBe(0);
    expect(s4.currentTurnPlayerId).toBe('p1');
  });

  it('DLC 2 (seven_zero): 7 triggers hand swap target selection and 0 rotates all hands', () => {
    const { state, rng } = makeMatch(['seven_zero'], 3, 9022);
    state.currentTurnPlayerId = 'p1';
    state.activeColor = 'red';
    state.discardPile = [makeCard('top', 'red', 'number', 4)];
    state.players[0].hand = [makeCard('r_7', 'red', 'number', 7), makeCard('p1_a', 'blue', 'number', 1)];
    state.players[1].hand = [makeCard('p2_a', 'green', 'number', 5), makeCard('p2_b', 'yellow', 'number', 6)];
    state.players[2].hand = [makeCard('p3_a', 'red', 'number', 0), makeCard('p3_b', 'blue', 'number', 8)];

    const s1 = exec(state, 'p1', { type: 'PLAY_CARD', cardId: 'r_7', declareUno: true }, rng);
    expect(s1.phase).toBe('CHOOSE_SWAP_TARGET');
    const s2 = exec(s1, 'p1', { type: 'CHOOSE_SWAP_TARGET', targetPlayerId: 'p2' }, rng);
    expect(s2.phase).toBe('PLAY_TURN');
    expect(s2.players[0].hand.map((c) => c.id)).toEqual(['p2_a', 'p2_b']);
    expect(s2.players[1].hand.map((c) => c.id)).toEqual(['p1_a']);

    s2.currentTurnPlayerId = 'p3';
    s2.direction = 1;
    s2.activeColor = 'red';
    const beforeP1 = s2.players[0].hand.map((c) => c.id);
    const beforeP2 = s2.players[1].hand.map((c) => c.id);
    const s3 = exec(s2, 'p3', { type: 'PLAY_CARD', cardId: 'p3_a', declareUno: true }, rng);
    expect(s3.players[0].hand.map((c) => c.id)).toEqual(['p3_b']);
    expect(s3.players[1].hand.map((c) => c.id)).toEqual(beforeP1);
    expect(s3.players[2].hand.map((c) => c.id)).toEqual(beforeP2);
  });

  it('DLC 3 (jump_in): allows an out-of-turn player with exact matching card to Jump-In and steal turn order', () => {
    const { state, rng } = makeMatch(['jump_in'], 4, 9033);
    state.currentTurnPlayerId = 'p2';
    state.activeColor = 'blue';
    state.discardPile = [makeCard('top_b5', 'blue', 'number', 5)];
    state.players[2].hand = [
      makeCard('p3_b5', 'blue', 'number', 5),
      makeCard('p3_y1', 'yellow', 'number', 1),
    ];

    const p3View = unoModule.projectViewForPlayer(state, 'p3') as UnoPlayerView;
    expect(p3View.availableActions?.jumpInCardIds).toEqual(['p3_b5']);

    const afterJump = exec(
      state,
      'p3',
      { type: 'JUMP_IN', cardId: 'p3_b5', declareUno: true },
      rng,
    );
    expect(afterJump.discardPile[afterJump.discardPile.length - 1].id).toBe('p3_b5');
    expect(afterJump.currentTurnPlayerId).toBe('p4');
  });

  it('DLC 4 (no_mercy): draws until playable (capped at 5) and eliminates player at 25+ cards', () => {
    const { state, rng } = makeMatch(['no_mercy'], 3, 9044);
    state.currentTurnPlayerId = 'p1';
    state.activeColor = 'red';
    state.discardPile = [makeCard('top', 'red', 'number', 9)];
    state.players[0].hand = Array.from({ length: 23 }, (_, i) =>
      makeCard(`h_${i}`, 'green', 'number', 1),
    );
    state.drawPile = [
      makeCard('d1', 'blue', 'number', 2),
      makeCard('d2', 'yellow', 'number', 3),
      makeCard('d3', 'green', 'number', 4),
      makeCard('d4', 'yellow', 'number', 5),
      makeCard('d5', 'blue', 'number', 6),
    ];

    const afterDraw = exec(state, 'p1', { type: 'DRAW_CARD' }, rng);
    expect(afterDraw.players[0].eliminated).toBe(true);
    expect(afterDraw.players[0].hand.length).toBeGreaterThanOrEqual(25);
    expect(afterDraw.currentTurnPlayerId).toBe('p2');
  });
});
