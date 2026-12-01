import { describe, expect, it } from 'vitest';
import {
  GEM_COLORS,
  SPLENDOR_DEVELOPMENT_CARDS,
  SPLENDOR_NOBLES,
  TOKEN_COLORS,
  type SplendorCommand,
} from '@deskgame/shared';
import { DeterministicRNG } from '../../../engine/rng.js';
import { splendorModule } from '../module.js';
import type { SplendorFullState } from '../state.js';

function makePlayers(count: number) {
  return Array.from({ length: count }, (_, idx) => ({
    id: `u${idx + 1}`,
    name: `Player ${idx + 1}`,
    seatIndex: idx,
  }));
}

function getTotalBankAndPlayerTokens(state: SplendorFullState): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const c of TOKEN_COLORS) {
    let sum = state.bank[c];
    for (const p of state.players) {
      sum += p.tokens[c];
    }
    totals[c] = sum;
  }
  return totals;
}

describe('Splendor Game Module', () => {
  it('validates official card deck invariants (90 cards, 18 per color, 10 nobles)', () => {
    expect(SPLENDOR_DEVELOPMENT_CARDS).toHaveLength(90);
    expect(SPLENDOR_NOBLES).toHaveLength(10);
    expect(SPLENDOR_DEVELOPMENT_CARDS.filter((c) => c.tier === 1)).toHaveLength(40);
    expect(SPLENDOR_DEVELOPMENT_CARDS.filter((c) => c.tier === 2)).toHaveLength(30);
    expect(SPLENDOR_DEVELOPMENT_CARDS.filter((c) => c.tier === 3)).toHaveLength(20);
    for (const color of GEM_COLORS) {
      expect(SPLENDOR_DEVELOPMENT_CARDS.filter((c) => c.bonus === color)).toHaveLength(18);
    }
  });

  it('sets up 2/3/4 player games with exact bank and noble counts', () => {
    const rng = new DeterministicRNG(101);
    const s2 = splendorModule.setupGame(makePlayers(2), {}, rng);
    expect(s2.bank.white).toBe(4);
    expect(s2.bank.gold).toBe(5);
    expect(s2.nobles).toHaveLength(3);

    const s3 = splendorModule.setupGame(makePlayers(3), {}, rng);
    expect(s3.bank.blue).toBe(5);
    expect(s3.nobles).toHaveLength(4);

    const s4 = splendorModule.setupGame(makePlayers(4), {}, rng);
    expect(s4.bank.black).toBe(7);
    expect(s4.nobles).toHaveLength(5);
    expect(s4.market[1].visible).toHaveLength(4);
    expect(s4.market[1].deck).toHaveLength(36);
  });

  it('enforces gem taking rules (3 different, fewer when <3 colors left, >=4 for 2 same)', () => {
    const rng = new DeterministicRNG(202);
    let state = splendorModule.setupGame(makePlayers(2), {}, rng);

    // Reject duplicate colors
    expect(
      splendorModule.validateCommand(state, 'u1', {
        type: 'TAKE_DIFFERENT_GEMS',
        colors: ['white', 'white', 'blue'],
      }).valid,
    ).toBe(false);

    // Reject taking < 3 when >= 3 colors available
    expect(
      splendorModule.validateCommand(state, 'u1', {
        type: 'TAKE_DIFFERENT_GEMS',
        colors: ['white', 'blue'],
      }).valid,
    ).toBe(false);

    // Reject wrong turn
    expect(
      splendorModule.validateCommand(state, 'u2', {
        type: 'TAKE_SAME_GEMS',
        color: 'red',
      }).valid,
    ).toBe(false);

    // Valid take 2 same when bank === 4
    expect(
      splendorModule.validateCommand(state, 'u1', {
        type: 'TAKE_SAME_GEMS',
        color: 'red',
      }).valid,
    ).toBe(true);

    state = splendorModule.applyCommand(state, 'u1', { type: 'TAKE_SAME_GEMS', color: 'red' }, rng)
      .nextState;
    expect(state.bank.red).toBe(2);

    // Next player cannot take 2 red when only 2 left
    expect(
      splendorModule.validateCommand(state, 'u2', {
        type: 'TAKE_SAME_GEMS',
        color: 'red',
      }).valid,
    ).toBe(false);

    // Drain 3 colors completely in test state to verify <3 colors rule
    const lowBankState = structuredClone(state);
    lowBankState.bank.white = 0;
    lowBankState.bank.blue = 0;
    lowBankState.bank.green = 0;
    // Only red and black have > 0
    expect(
      splendorModule.validateCommand(lowBankState, 'u2', {
        type: 'TAKE_DIFFERENT_GEMS',
        colors: ['red'],
      }).valid,
    ).toBe(false);
    expect(
      splendorModule.validateCommand(lowBankState, 'u2', {
        type: 'TAKE_DIFFERENT_GEMS',
        colors: ['red', 'black'],
      }).valid,
    ).toBe(true);
  });

  it('handles reserve (market + blind), >10 gem discard branch, and strict privacy projection', () => {
    const rng = new DeterministicRNG(303);
    let state = splendorModule.setupGame(makePlayers(2), {}, rng);

    // Give u1 9 tokens so blind reserve pushes them to 10 (no discard), then another action pushes >10
    state.players[0].tokens = { white: 3, blue: 3, green: 3, red: 0, black: 0, gold: 0 };
    state.bank = { white: 1, blue: 1, green: 1, red: 4, black: 4, gold: 5 };

    // Blind reserve top of tier 3
    const res1 = splendorModule.applyCommand(
      state,
      'u1',
      { type: 'RESERVE_CARD', source: { kind: 'DECK_TOP', tier: 3 } },
      rng,
    );
    state = res1.nextState;
    expect(state.players[0].tokens.gold).toBe(1);
    expect(state.players[0].reservedCards).toHaveLength(1);
    expect(state.phase).toBe('MAIN_ACTION');
    expect(state.pendingInteraction.expectedActors).toEqual(['u2']);

    // Check view projection: u1 sees blind card details; u2 and spectator see masked=true and no deck array
    const viewU1 = splendorModule.projectViewForPlayer(state, 'u1');
    const viewU2 = splendorModule.projectViewForPlayer(state, 'u2');
    const viewSpec = splendorModule.projectViewForSpectator(state);

    expect(viewU1.players[0].reservedCards[0].masked).toBe(false);
    expect(viewU2.players[0].reservedCards[0]).toEqual({
      masked: true,
      isBlind: true,
      deckType: 'BASE',
      tier: 3,
    });
    expect(viewSpec.players[0].reservedCards[0]).toEqual({
      masked: true,
      isBlind: true,
      deckType: 'BASE',
      tier: 3,
    });
    expect((viewU2.market[1] as Record<string, unknown>).deck).toBeUndefined();
    expect(viewU2.market[1].deckRemainingCount).toBe(36);

    // u2 takes 2 black
    state = splendorModule.applyCommand(state, 'u2', { type: 'TAKE_SAME_GEMS', color: 'black' }, rng)
      .nextState;

    // u1 takes 3 different gems -> reaches 13 tokens -> must discard 3
    state = splendorModule.applyCommand(
      state,
      'u1',
      { type: 'TAKE_DIFFERENT_GEMS', colors: ['white', 'blue', 'green'] },
      rng,
    ).nextState;
    expect(state.phase).toBe('DISCARD_GEMS');
    expect(state.pendingInteraction.expectedActors).toEqual(['u1']);

    // Reject wrong discard count
    expect(
      splendorModule.validateCommand(state, 'u1', {
        type: 'DISCARD_GEMS',
        tokens: { white: 2 },
      }).valid,
    ).toBe(false);

    // Valid discard of 3
    state = splendorModule.applyCommand(
      state,
      'u1',
      { type: 'DISCARD_GEMS', tokens: { white: 1, blue: 1, green: 1 } },
      rng,
    ).nextState;
    expect(state.phase).toBe('MAIN_ACTION');
    expect(state.pendingInteraction.expectedActors).toEqual(['u2']);
    expect(getTotalBankAndPlayerTokens(state)).toEqual({
      white: 4,
      blue: 4,
      green: 4,
      red: 4,
      black: 4,
      gold: 5,
    });
  });

  it('handles explicit gold substitution payment, multi-noble choice, and 15-pt tie-breaker', () => {
    const rng = new DeterministicRNG(404);
    const state = splendorModule.setupGame(makePlayers(2), {}, rng);

    // Setup u1 with bonuses just short of two nobles, and 13 points
    const toBase = (c: (typeof SPLENDOR_DEVELOPMENT_CARDS)[number]) => ({
      ...c,
      deckType: 'BASE' as const,
    });
    const whiteCards = SPLENDOR_DEVELOPMENT_CARDS.filter((c) => c.bonus === 'white')
      .slice(0, 4)
      .map(toBase);
    const blueCards = SPLENDOR_DEVELOPMENT_CARDS.filter((c) => c.bonus === 'blue')
      .slice(0, 4)
      .map(toBase);
    const blackCards = SPLENDOR_DEVELOPMENT_CARDS.filter((c) => c.bonus === 'black')
      .slice(0, 3)
      .map(toBase);
    // Give u1 3 white, 4 blue, 3 black bonuses -> buying 1 more white card qualifies for both N10 (4W,4B) & N08? Let's set exact nobles
    state.nobles = [
      SPLENDOR_NOBLES[9], // s_n_10: 4 white, 4 blue
      SPLENDOR_NOBLES[6], // s_n_07: 4 white, 4 black
      SPLENDOR_NOBLES[0], // s_n_01: 3W,3B,3Bk
    ];
    state.players[0].purchasedCards = [
      ...whiteCards.slice(0, 3),
      ...blueCards.slice(0, 4),
      ...blackCards.slice(0, 3),
      // Add one 12-pt equivalent via high cards
      toBase(SPLENDOR_DEVELOPMENT_CARDS.find((c) => c.id === 's_c_74')!), // 5 pts (black) -> now 4 black!
      toBase(SPLENDOR_DEVELOPMENT_CARDS.find((c) => c.id === 's_c_78')!), // 5 pts (blue)
      toBase(SPLENDOR_DEVELOPMENT_CARDS.find((c) => c.id === 's_c_70')!), // 3 pts (red)
    ]; // total points = 13 + card points from slices
    const targetCard = toBase(SPLENDOR_DEVELOPMENT_CARDS.find((c) => c.id === 's_c_23')!); // tier 1 white, cost 3 blue (covered by u1's 4+ blue bonus!)
    state.market[1].visible[0] = targetCard;
    state.players[0].tokens = { white: 0, blue: 0, green: 0, red: 0, black: 0, gold: 1 };

    // Purchase s_c_23 (free due to bonuses) -> unlocks s_n_10 and s_n_07 simultaneously!
    let next = splendorModule.applyCommand(
      state,
      'u1',
      { type: 'PURCHASE_CARD', source: 'MARKET', cardId: targetCard.id },
      rng,
    ).nextState;

    expect(next.phase).toBe('CHOOSE_NOBLE');
    expect(next.pendingInteraction.expectedActors).toEqual(['u1']);
    const actions = splendorModule.projectViewForPlayer(next, 'u1').availableActions!;
    expect(actions.selectableNobleIds).toEqual(['s_n_10', 's_n_07', 's_n_01']);

    next = splendorModule.applyCommand(next, 'u1', { type: 'CHOOSE_NOBLE', nobleId: 's_n_10' }, rng)
      .nextState;
    expect(next.finalRoundTriggered).toBe(true);
    expect(next.phase).toBe('MAIN_ACTION');
    expect(next.pendingInteraction.expectedActors).toEqual(['u2']);

    // u2 finishes the round with equal points but MORE cards -> u1 wins tiebreaker!
    const u1Pts = splendorModule.projectViewForPlayer(next, 'u1').players[0].points;
    next.players[1].purchasedCards = [
      ...Array.from({ length: u1Pts }, () => ({
        deckType: 'BASE' as const,
        id: 'mock_1pt',
        tier: 1 as const,
        bonus: 'red' as const,
        points: 1,
        cost: { white: 0, blue: 0, green: 0, red: 0, black: 0 },
      })),
    ];
    next.players[1].tokens.gold = 2;
    const cheapCard = toBase(SPLENDOR_DEVELOPMENT_CARDS.find((c) => c.id === 's_c_21')!); // 0 pts, cost 2R,1Bk
    next.market[1].visible[1] = cheapCard;
    // u2 buys with explicit gold substitution (2 red bonus + 1 gold for 1 black)
    next = splendorModule.applyCommand(
      next,
      'u2',
      {
        type: 'PURCHASE_CARD',
        source: 'MARKET',
        cardId: cheapCard.id,
        payment: { gold: 1 },
      },
      rng,
    ).nextState;

    expect(next.phase).toBe('FINISHED');
    expect(next.winnerIds).toEqual(['u1']);
    const summary = splendorModule.extractMatchResult!(next)!;
    expect(summary.winnerIds).toEqual(['u1']);
    expect(summary.rankings[0].playerId).toBe('u1');
    expect(summary.rankings[0].rank).toBe(1);
    expect(summary.rankings[1].rank).toBe(2);
  });

  it('plays a complete deterministic full game to FINISHED while preserving token conservation', () => {
    const rng = new DeterministicRNG(98765);
    let state = splendorModule.setupGame(makePlayers(3), {}, rng);
    let steps = 0;

    while (state.phase !== 'FINISHED' && steps < 400) {
      const actorId = state.pendingInteraction.expectedActors[0];
      const view = splendorModule.projectViewForPlayer(state, actorId);
      const actions = view.availableActions!;
      let cmd: SplendorCommand;

      if (state.phase === 'DISCARD_GEMS') {
        const me = view.players.find((p) => p.id === actorId)!;
        const discard: Record<string, number> = {};
        let left = actions.mustDiscardCount;
        for (const c of TOKEN_COLORS) {
          if (left <= 0) break;
          const take = Math.min(left, me.tokens[c]);
          if (take > 0) {
            discard[c] = take;
            left -= take;
          }
        }
        cmd = { type: 'DISCARD_GEMS', tokens: discard };
      } else if (state.phase === 'CHOOSE_NOBLE') {
        cmd = { type: 'CHOOSE_NOBLE', nobleId: actions.selectableNobleIds[0] };
      } else if (actions.purchasableMarketCardIds.length > 0) {
        // Prefer highest point card
        const cardId = actions.purchasableMarketCardIds[actions.purchasableMarketCardIds.length - 1];
        cmd = { type: 'PURCHASE_CARD', source: 'MARKET', cardId };
      } else if (actions.purchasableReservedCardIds.length > 0) {
        cmd = {
          type: 'PURCHASE_CARD',
          source: 'RESERVED',
          cardId: actions.purchasableReservedCardIds[0],
        };
      } else if (actions.requiredDifferentCount > 0) {
        const picked = actions.canTakeDifferentColors.slice(0, actions.requiredDifferentCount);
        cmd = { type: 'TAKE_DIFFERENT_GEMS', colors: picked };
      } else if (actions.canTakeSameColors.length > 0) {
        cmd = { type: 'TAKE_SAME_GEMS', color: actions.canTakeSameColors[0] };
      } else if (actions.reservableMarketCardIds.length > 0) {
        cmd = {
          type: 'RESERVE_CARD',
          source: { kind: 'MARKET', cardId: actions.reservableMarketCardIds[0] },
        };
      } else {
        cmd = { type: 'PASS_TURN' };
      }

      const check = splendorModule.validateCommand(state, actorId, cmd);
      expect(check.valid).toBe(true);
      state = splendorModule.applyCommand(state, actorId, cmd, rng).nextState;

      // Token conservation invariant on every single step
      const totals = getTotalBankAndPlayerTokens(state);
      for (const c of GEM_COLORS) {
        expect(totals[c]).toBe(5);
      }
      expect(totals.gold).toBe(5);
      steps += 1;
    }

    expect(state.phase).toBe('FINISHED');
    expect(state.winnerIds.length).toBeGreaterThanOrEqual(1);
    const summary = splendorModule.extractMatchResult!(state);
    expect(summary).not.toBeNull();
    expect(summary!.rankings[0].score).toBeGreaterThanOrEqual(15);
  });
});
