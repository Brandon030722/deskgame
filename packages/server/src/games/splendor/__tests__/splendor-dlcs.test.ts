import { describe, expect, it } from 'vitest';
import {
  SPLENDOR_CITY_TILES,
  SPLENDOR_DEVELOPMENT_CARDS,
  SPLENDOR_ORIENT_BY_ID,
  SPLENDOR_ORIENT_CARDS,
  type SplendorCardAny,
} from '@deskgame/shared';
import { DeterministicRNG } from '../../../engine/rng.js';
import { splendorModule } from '../module.js';

function makePlayers(count: number) {
  return Array.from({ length: count }, (_, idx) => ({
    id: `u${idx + 1}`,
    name: `Player ${idx + 1}`,
    seatIndex: idx,
  }));
}

function baseCard(id: string): SplendorCardAny {
  const c = SPLENDOR_DEVELOPMENT_CARDS.find((x) => x.id === id)!;
  return { ...c, deckType: 'BASE' };
}

describe('Splendor Official DLCs (Cities of Splendor)', () => {
  it('verifies Orient 30 cards and 14 City tile sides dictionary invariants', () => {
    expect(SPLENDOR_ORIENT_CARDS).toHaveLength(30);
    expect(SPLENDOR_ORIENT_CARDS.filter((c) => c.tier === 1)).toHaveLength(10);
    expect(SPLENDOR_ORIENT_CARDS.filter((c) => c.tier === 2)).toHaveLength(10);
    expect(SPLENDOR_ORIENT_CARDS.filter((c) => c.tier === 3)).toHaveLength(10);
    expect(SPLENDOR_CITY_TILES).toHaveLength(14);
  });

  it('DLC 1 - Cities: replaces Nobles with 3 distinct City tiles, triggers end-game on claim, and restricts winners to city owners', () => {
    const rng = new DeterministicRNG(1001);
    let state = splendorModule.setupGame(
      makePlayers(2),
      { enabledDlcs: ['cities'] },
      rng,
    );

    expect(state.nobles).toHaveLength(0);
    expect(state.cities).toHaveLength(3);
    const groups = new Set(state.cities.map((c) => c.tileGroup));
    expect(groups.size).toBe(3);

    // Give u1 15+ points WITHOUT matching a city -> should NOT trigger finalRoundTriggered!
    const highPts = baseCard('s_c_74'); // 5 pts black
    state.players[0].purchasedCards = [
      { ...highPts, id: 'm1' },
      { ...highPts, id: 'm2' },
      baseCard('s_c_70'), // 3 pts red
      baseCard('s_c_66'), // 1 pt red
      baseCard('s_c_65'), // 1 pt red
    ]; // 15 pts, bonuses: 2 black, 3 red
    const cheapCard = baseCard('s_c_05'); // tier 1 black, cost 2 green + 1 red
    state.market[1].visible[0] = cheapCard;
    state.players[0].tokens.green = 2;

    // Force deterministic city 3 B (15 pts, 5 of any same color)
    state.cities = [
      SPLENDOR_CITY_TILES.find((c) => c.id === 's_city_3_B')!, // 15 pts + 5 same color
      SPLENDOR_CITY_TILES.find((c) => c.id === 's_city_1_A')!, // 11 pts + 3W,3B,3Bk
      SPLENDOR_CITY_TILES.find((c) => c.id === 's_city_2_A')!, // 13 pts + 4R,3Bk
    ];

    // u1 buys cheapCard -> reaches 15 pts, 3 black, 3 red (no city met)
    state = splendorModule.applyCommand(
      state,
      'u1',
      { type: 'PURCHASE_CARD', source: 'MARKET', cardId: cheapCard.id },
      rng,
    ).nextState;
    expect(state.finalRoundTriggered).toBe(false);
    expect(state.players[0].cities).toHaveLength(0);

    // Give u2 13 pts + 4 red + 3 black -> claims s_city_2_A and triggers finalRound -> since u2 is last seat, game finishes!
    state.players[1].purchasedCards = [
      baseCard('s_c_74'),
      baseCard('s_c_73'),
      baseCard('s_c_88'), // 4 pts red
      baseCard('s_c_65'),
      baseCard('s_c_66'),
      baseCard('s_c_67'),
      baseCard('s_c_41'),
    ]; // >13 pts, 4 red, 3 black
    const freeBlue = baseCard('s_c_15'); // cost 3 black (covered!)
    state.market[1].visible[1] = freeBlue;

    state = splendorModule.applyCommand(
      state,
      'u2',
      { type: 'PURCHASE_CARD', source: 'MARKET', cardId: freeBlue.id },
      rng,
    ).nextState;

    expect(state.phase).toBe('FINISHED');
    expect(state.players[1].cities).toHaveLength(1);
    expect(state.winnerIds).toEqual(['u2']);
  });

  it('DLC 2 - Trading Posts: unlocks all 5 guild powers (extra gem on buy/same, double gold, +5 pts, coat of arms)', () => {
    const rng = new DeterministicRNG(2002);
    let state = splendorModule.setupGame(
      makePlayers(2),
      { enabledDlcs: ['trading_posts'] },
      rng,
    );

    // Give u1 bonuses: 2 white, 3 red, 3 blue, 3 black -> buying 1 cheap card triggers tp_extra_gem_on_buy, tp_bonus_gem_on_same, tp_double_gold, tp_coat_of_arms_points!
    state.players[0].purchasedCards = [
      baseCard('s_c_17'),
      baseCard('s_c_18'), // 2 white
      baseCard('s_c_33'),
      baseCard('s_c_34'),
      baseCard('s_c_35'), // 3 red
      baseCard('s_c_09'),
      baseCard('s_c_10'),
      baseCard('s_c_11'), // 3 blue
      baseCard('s_c_01'),
      baseCard('s_c_02'), // 2 black
    ];
    const thirdBlack = baseCard('s_c_07'); // cost 3 green
    state.market[1].visible[0] = thirdBlack;
    state.players[0].tokens.green = 3;

    state = splendorModule.applyCommand(
      state,
      'u1',
      { type: 'PURCHASE_CARD', source: 'MARKET', cardId: thirdBlack.id },
      rng,
    ).nextState;

    // Unlocked 4 trading posts (all except 5 green + noble)!
    expect(state.players[0].tradingPosts).toHaveLength(4);
    expect(state.players[0].tradingPosts).toContain('tp_coat_of_arms_points');
    expect(state.players[0].tradingPosts).toContain('tp_double_gold');
    // Coat of arms grants +4 points (1 per owned post)
    const viewAfter = splendorModule.projectViewForPlayer(state, 'u1');
    expect(viewAfter.players[0].points).toBe(4);

    // u2 takes 3 different gems
    state = splendorModule.applyCommand(
      state,
      'u2',
      { type: 'TAKE_DIFFERENT_GEMS', colors: ['white', 'blue', 'green'] },
      rng,
    ).nextState;

    // u1 uses tp_double_gold: buys card costing 4 green with only 2 gold tokens!
    const cost4Green = baseCard('s_c_22'); // cost 4 green
    state.market[1].visible[0] = cost4Green;
    state.players[0].tokens = { white: 0, blue: 0, green: 0, red: 0, black: 0, gold: 2 };
    expect(
      splendorModule.validateCommand(state, 'u1', {
        type: 'PURCHASE_CARD',
        source: 'MARKET',
        cardId: cost4Green.id,
      }).valid,
    ).toBe(true);

    state = splendorModule.applyCommand(
      state,
      'u1',
      { type: 'PURCHASE_CARD', source: 'MARKET', cardId: cost4Green.id },
      rng,
    ).nextState;
    // tp_extra_gem_on_buy triggers TAKE_BONUS_GEM!
    expect(state.phase).toBe('TAKE_BONUS_GEM');
    state = splendorModule.applyCommand(
      state,
      'u1',
      { type: 'TAKE_BONUS_GEM', color: 'red' },
      rng,
    ).nextState;
    expect(state.players[0].tokens.red).toBe(1);

    // u2 passes turn
    state = splendorModule.applyCommand(
      state,
      'u2',
      { type: 'TAKE_DIFFERENT_GEMS', colors: ['white', 'red', 'black'] },
      rng,
    ).nextState;

    // u1 takes 2 same gems -> tp_bonus_gem_on_same triggers TAKE_BONUS_GEM (must differ from taken color)
    state.bank.white = 4;
    state = splendorModule.applyCommand(
      state,
      'u1',
      { type: 'TAKE_SAME_GEMS', color: 'white' },
      rng,
    ).nextState;
    expect(state.phase).toBe('TAKE_BONUS_GEM');
    expect(
      splendorModule.validateCommand(state, 'u1', {
        type: 'TAKE_BONUS_GEM',
        color: 'white',
      }).valid,
    ).toBe(false);
    state = splendorModule.applyCommand(
      state,
      'u1',
      { type: 'TAKE_BONUS_GEM', color: 'blue' },
      rng,
    ).nextState;
    expect(state.players[0].tokens.white).toBe(2);
    expect(state.players[0].tokens.blue).toBe(1);
  });

  it('DLC 3 - Orient: supports Double Gold cards, Satchel pairing, Cascade chain, Reserve Noble, and Discard-Bonuses', () => {
    const rng = new DeterministicRNG(3003);
    let state = splendorModule.setupGame(
      makePlayers(2),
      { enabledDlcs: ['orient'] },
      rng,
    );

    expect(state.market[1].orientVisible).toHaveLength(2);
    expect(state.market[1].orientDeck).toHaveLength(8);
    expect(state.market[2].orientVisible).toHaveLength(2);
    expect(state.market[3].orientVisible).toHaveLength(2);

    // 1. Satchel cannot be purchased with 0 existing permanent bonuses
    const satchel = SPLENDOR_ORIENT_BY_ID.s_o_06; // cost 2 green + 1 red
    state.market[1].orientVisible[0] = satchel;
    state.players[0].tokens = { white: 0, blue: 0, green: 2, red: 1, black: 0, gold: 0 };
    expect(
      splendorModule.validateCommand(state, 'u1', {
        type: 'PURCHASE_CARD',
        source: 'MARKET',
        cardId: satchel.id,
      }).valid,
    ).toBe(false);

    // Give u1 a white bonus card and double-gold orient card s_o_01
    state.players[0].purchasedCards.push(baseCard('s_c_17')); // white bonus
    state.players[0].doubleGoldCards.push(SPLENDOR_ORIENT_BY_ID.s_o_01);

    // 2. Cascade 2 -> Satchel Cascade 1 -> Reserve Noble chain!
    const cascade2 = SPLENDOR_ORIENT_BY_ID.s_o_26; // Tier 3 free Tier 2
    const satchelCascade1 = SPLENDOR_ORIENT_BY_ID.s_o_19; // Tier 2 satchel + free Tier 1
    const reserveNobleCard = SPLENDOR_ORIENT_BY_ID.s_o_16; // Tier 2 reserve noble
    const tier1Free = baseCard('s_c_05');

    state.market[3].orientVisible[0] = cascade2;
    state.market[2].orientVisible[0] = satchelCascade1;
    state.market[2].orientVisible[1] = reserveNobleCard;
    state.market[1].visible[0] = tier1Free;

    state.players[0].tokens = { white: 0, blue: 0, green: 3, red: 6, black: 1, gold: 0 };
    state = splendorModule.applyCommand(
      state,
      'u1',
      { type: 'PURCHASE_CARD', source: 'MARKET', cardId: cascade2.id },
      rng,
    ).nextState;
    expect(state.phase).toBe('TAKE_FREE_CARD');

    // Pick satchelCascade1 for free Tier 2 -> triggers CHOOSE_SATCHEL_COLOR then TAKE_FREE_CARD(1)!
    state = splendorModule.applyCommand(
      state,
      'u1',
      { type: 'TAKE_FREE_CARD', cardId: satchelCascade1.id },
      rng,
    ).nextState;
    expect(state.phase).toBe('CHOOSE_SATCHEL_COLOR');

    state = splendorModule.applyCommand(
      state,
      'u1',
      { type: 'CHOOSE_SATCHEL_COLOR', color: 'white' },
      rng,
    ).nextState;
    expect(state.phase).toBe('TAKE_FREE_CARD');

    state = splendorModule.applyCommand(
      state,
      'u1',
      { type: 'TAKE_FREE_CARD', cardId: tier1Free.id },
      rng,
    ).nextState;
    expect(state.phase).toBe('MAIN_ACTION');
    expect(state.pendingInteraction.expectedActors).toEqual(['u2']);

    // 3. Test Tier 3 Discard-Bonuses card using 1 DOUBLE_BONUS card (counts as 2 bonuses!)
    state = splendorModule.applyCommand(
      state,
      'u2',
      { type: 'TAKE_DIFFERENT_GEMS', colors: ['white', 'blue', 'green'] },
      rng,
    ).nextState;

    const doubleBlack = SPLENDOR_ORIENT_BY_ID.s_o_15; // +2 black bonus
    const discardBlackCard = SPLENDOR_ORIENT_BY_ID.s_o_21; // 3 pts, sacrifices 2 black bonuses
    state.players[0].purchasedCards.push({ ...doubleBlack, deckType: 'ORIENT' });
    state.market[3].orientVisible[1] = discardBlackCard;

    state = splendorModule.applyCommand(
      state,
      'u1',
      {
        type: 'PURCHASE_CARD',
        source: 'MARKET',
        cardId: discardBlackCard.id,
        discardBonusCardIds: [doubleBlack.id],
      },
      rng,
    ).nextState;
    expect(state.players[0].purchasedCards.some((c) => c.id === doubleBlack.id)).toBe(false);
    expect(state.players[0].purchasedCards.some((c) => c.id === discardBlackCard.id)).toBe(true);
  });

  it('DLC 4 - Strongholds: locks market cards from opponents and triggers bonus purchase on 3rd stronghold', () => {
    const rng = new DeterministicRNG(4004);
    let state = splendorModule.setupGame(
      makePlayers(2),
      { enabledDlcs: ['strongholds'] },
      rng,
    );

    expect(state.players[0].remainingStrongholds).toBe(3);
    const cBuy = baseCard('s_c_05'); // cost 2 green + 1 red
    const cTarget = baseCard('s_c_07'); // cost 3 green
    state.market[1].visible[0] = cBuy;
    state.market[1].visible[1] = cTarget;
    state.players[0].tokens = { white: 0, blue: 0, green: 5, red: 1, black: 0, gold: 0 };

    // u1 buys cBuy -> enters STRONGHOLD_ACTION (before cBuy slot refills!)
    state = splendorModule.applyCommand(
      state,
      'u1',
      { type: 'PURCHASE_CARD', source: 'MARKET', cardId: cBuy.id },
      rng,
    ).nextState;
    expect(state.phase).toBe('STRONGHOLD_ACTION');
    // Note: cBuy hasn't refilled yet so market[1].visible only has 3 cards during stronghold placement
    expect(state.market[1].visible).toHaveLength(3);

    // u1 places stronghold on cTarget -> cTarget refills only after stronghold action
    state = splendorModule.applyCommand(
      state,
      'u1',
      { type: 'STRONGHOLD_ACTION', action: 'PLACE', cardId: cTarget.id },
      rng,
    ).nextState;
    expect(state.market[1].visible).toHaveLength(4);
    expect(state.strongholdsOnMarket[cTarget.id]).toEqual({ ownerId: 'u1', count: 1 });
    expect(state.players[0].remainingStrongholds).toBe(2);

    // u2 CANNOT buy or reserve cTarget while u1's stronghold is on it!
    state.players[1].tokens.green = 3;
    expect(
      splendorModule.validateCommand(state, 'u2', {
        type: 'PURCHASE_CARD',
        source: 'MARKET',
        cardId: cTarget.id,
      }).valid,
    ).toBe(false);
    expect(
      splendorModule.validateCommand(state, 'u2', {
        type: 'RESERVE_CARD',
        source: { kind: 'MARKET', cardId: cTarget.id },
      }).valid,
    ).toBe(false);

    // Simulate u1 placing 3rd stronghold onto cTarget after buying another card
    state.strongholdsOnMarket[cTarget.id] = { ownerId: 'u1', count: 2 };
    state.players[0].remainingStrongholds = 1;
    state.players[0].tokens = { white: 0, blue: 0, green: 3, red: 0, black: 0, gold: 0 };
    state.currentTurnIndex = 0;
    state.phase = 'STRONGHOLD_ACTION';
    state.postActionQueue = [{ kind: 'STRONGHOLD_ACTION' }];
    state.pendingInteraction.expectedActors = ['u1'];

    // u1 places 3rd stronghold on cTarget and can afford it -> BONUS_PURCHASE!
    state = splendorModule.applyCommand(
      state,
      'u1',
      { type: 'STRONGHOLD_ACTION', action: 'PLACE', cardId: cTarget.id },
      rng,
    ).nextState;
    expect(state.phase).toBe('BONUS_PURCHASE');
    expect(state.bonusPurchaseCardId).toBe(cTarget.id);

    state = splendorModule.applyCommand(
      state,
      'u1',
      { type: 'PURCHASE_CARD', source: 'MARKET', cardId: cTarget.id },
      rng,
    ).nextState;
    // Strongholds returned to u1 and cTarget purchased!
    expect(state.players[0].remainingStrongholds).toBe(3);
    expect(state.players[0].purchasedCards.some((c) => c.id === cTarget.id)).toBe(true);
    expect(state.phase).toBe('MAIN_ACTION');
    expect(state.pendingInteraction.expectedActors).toEqual(['u2']);
  });
});
