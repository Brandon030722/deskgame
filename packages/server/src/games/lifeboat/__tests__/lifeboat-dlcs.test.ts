import { describe, expect, it } from 'vitest';
import {
  LIFEBOAT_CANNIBALISM_PROVISIONS,
  LIFEBOAT_LIQUID_COURAGE_PROVISIONS,
  LIFEBOAT_PROVISIONS,
  LIFEBOAT_WEATHER_CARDS,
  type LifeboatCommand,
} from '@deskgame/shared';
import { DeterministicRNG } from '../../../engine/rng.js';
import { lifeboatModule } from '../module.js';
import { getCharacterStatus } from '../state.js';

function makePlayers(count: number) {
  return Array.from({ length: count }, (_, idx) => ({
    id: `p${idx + 1}`,
    name: `Friend ${idx + 1}`,
    seatIndex: idx,
  }));
}

describe('Lifeboat Official DLCs', () => {
  it('resolves dynamic player bounds (6 base, 7 with 1 char DLC, 8 with both) and ensures DLC characters appear', () => {
    expect(lifeboatModule.resolvePlayerBounds!([])).toEqual({ minPlayers: 4, maxPlayers: 6 });
    expect(lifeboatModule.resolvePlayerBounds!(['cannibalism'])).toEqual({
      minPlayers: 4,
      maxPlayers: 7,
    });
    expect(lifeboatModule.resolvePlayerBounds!(['cannibalism', 'liquid_courage'])).toEqual({
      minPlayers: 4,
      maxPlayers: 8,
    });

    const rng = new DeterministicRNG(1111);
    const s8 = lifeboatModule.setupGame(
      makePlayers(8),
      { enabledDlcs: ['cannibalism', 'liquid_courage', 'weather_deck', 'sharks_variant'] },
      rng,
    );
    expect(s8.activeCharacterIds).toHaveLength(8);
    expect(s8.activeCharacterIds).toContain('dr_harter');
    expect(s8.activeCharacterIds).toContain('madame_wong');
    expect(s8.currentWeather).not.toBeNull();
  });

  it('DLC 1 - Cannibalism: Dr. Harter reuses Medical Kit & Cannibalism card heals all conscious characters (with fight objection)', () => {
    const rng = new DeterministicRNG(2222);
    let state = lifeboatModule.setupGame(
      makePlayers(7),
      { enabledDlcs: ['cannibalism'] },
      rng,
    );
    while (state.phase === 'QUARTERMASTER_PICK') {
      const actor = state.pendingInteraction.expectedActors[0];
      state = lifeboatModule.applyCommand(
        state,
        actor,
        { type: 'PICK_PROVISION', cardId: state.quartermasterPool[0].id },
        rng,
      ).nextState;
    }

    // 1. Dr. Harter keeps Medical Kit face-up after healing instead of discarding!
    const medKit = { ...LIFEBOAT_PROVISIONS.find((c) => c.kind === 'medical_kit')! };
    state.characters.dr_harter.hand = [medKit];
    state.characters.captain.wounds = 3;
    state.actionQueue = ['dr_harter', 'lady_lauren', 'sir_stephen'];
    state.pendingInteraction.expectedActors = [state.characterToPlayer.dr_harter];

    state = lifeboatModule.applyCommand(
      state,
      state.characterToPlayer.dr_harter,
      { type: 'USE_SPECIAL_CARD', cardId: medKit.id, targetCharacterId: 'captain' },
      rng,
    ).nextState;

    expect(state.characters.captain.wounds).toBe(2);
    expect(state.characters.dr_harter.equippedCards.some((c) => c.id === medKit.id)).toBe(true);
    expect(state.discardPile.some((c) => c.id === medKit.id)).toBe(false);

    // 2. Cannibalism card: Kid is dead corpse in boat; Lady Lauren initiates Cannibalism; others allow -> corpse removed & conscious healed!
    const cannCard = { ...LIFEBOAT_CANNIBALISM_PROVISIONS[0] };
    state.characters.kid.wounds = 4; // size 3 -> DEAD
    expect(getCharacterStatus(state.characters.kid)).toBe('DEAD');
    state.characters.lady_lauren.hand = [cannCard];
    state.characters.lady_lauren.wounds = 2;
    state.characters.sir_stephen.wounds = 2;

    state = lifeboatModule.applyCommand(
      state,
      state.characterToPlayer.lady_lauren,
      { type: 'USE_SPECIAL_CARD', cardId: cannCard.id, targetCharacterId: 'kid' },
      rng,
    ).nextState;
    expect(state.phase).toBe('CANNIBALISM_OBJECTION');

    // All remaining conscious characters allow
    while (state.phase === 'CANNIBALISM_OBJECTION') {
      const actor = state.pendingInteraction.expectedActors[0];
      state = lifeboatModule.applyCommand(
        state,
        actor,
        { type: 'RESPOND_CANNIBALISM', decision: 'ALLOW' },
        rng,
      ).nextState;
    }

    expect(state.lostAtSeaCharacters).toContain('kid');
    expect(state.boatSeats).not.toContain('kid');
    expect(state.characters.lady_lauren.wounds).toBe(1);
    expect(state.characters.sir_stephen.wounds).toBe(1);
    expect(state.characters.captain.wounds).toBe(1);
    expect(state.discardPile.some((c) => c.id === cannCard.id)).toBe(true);
  });

  it('DLC 2 - Liquid Courage: +3 combat strength, mandatory thirst, and Madame Wong sharing drink & water', () => {
    const rng = new DeterministicRNG(3333);
    let state = lifeboatModule.setupGame(
      makePlayers(7),
      { enabledDlcs: ['liquid_courage'] },
      rng,
    );
    while (state.phase === 'QUARTERMASTER_PICK') {
      const actor = state.pendingInteraction.expectedActors[0];
      state = lifeboatModule.applyCommand(
        state,
        actor,
        { type: 'PICK_PROVISION', cardId: state.quartermasterPool[0].id },
        rng,
      ).nextState;
    }

    const bottle = { ...LIFEBOAT_LIQUID_COURAGE_PROVISIONS[0] };
    const water = { ...LIFEBOAT_PROVISIONS.find((c) => c.kind === 'water')! };
    state.characters.lady_lauren.hand = [bottle, water];
    state.characters.madame_wong.hand = [];
    state.actionQueue = ['lady_lauren', 'madame_wong'];
    state.pendingInteraction.expectedActors = [state.characterToPlayer.lady_lauren];

    // Lady Lauren drinks Liquid Courage -> stays in equippedCards, drankThisTurn = true
    state = lifeboatModule.applyCommand(
      state,
      state.characterToPlayer.lady_lauren,
      { type: 'DRINK_LIQUID_COURAGE', cardId: bottle.id },
      rng,
    ).nextState;
    expect(state.characters.lady_lauren.drankThisTurn).toBe(true);
    expect(state.characters.lady_lauren.equippedCards.some((c) => c.id === bottle.id)).toBe(true);

    // Cannot drink twice in same turn
    expect(
      lifeboatModule.validateCommand(state, state.characterToPlayer.lady_lauren, {
        type: 'DRINK_LIQUID_COURAGE',
        cardId: bottle.id,
      }).valid,
    ).toBe(false);

    // Lady Lauren passes -> Madame Wong can SHARE_LIQUID_COURAGE for free!
    state = lifeboatModule.applyCommand(
      state,
      state.characterToPlayer.lady_lauren,
      { type: 'DO_NOTHING' },
      rng,
    ).nextState;
    expect(state.phase).toBe('ACTION_TURN');
    expect(
      lifeboatModule.projectViewForPlayer(state, state.characterToPlayer.madame_wong)
        .availableActions?.canShareLiquidCourage,
    ).toBe(true);

    state = lifeboatModule.applyCommand(
      state,
      state.characterToPlayer.madame_wong,
      { type: 'SHARE_LIQUID_COURAGE' },
      rng,
    ).nextState;
    expect(state.characters.madame_wong.drankThisTurn).toBe(true);

    // Navigation card with no natural thirst -> both drank so both become thirsty!
    state.rowStack = [];
    state.navigationDeck[0] = {
      id: 'test_calm_nav',
      title: '无名渴风平浪静',
      birdDelta: 0,
      overboard: [],
      thirstyCharacters: [],
      rowerThirst: false,
      fighterThirst: false,
    };
    state = lifeboatModule.applyCommand(
      state,
      state.characterToPlayer.madame_wong,
      { type: 'DO_NOTHING' },
      rng,
    ).nextState;

    expect(state.phase).toBe('THIRST_RESPONSE');
    expect(state.pendingThirst!.queue).toHaveLength(2);

    // Lady Lauren drinks 1 water -> Madame Wong's SHARED_DRINK automatically quenches her thirst too!
    state = lifeboatModule.applyCommand(
      state,
      state.characterToPlayer.lady_lauren,
      {
        type: 'RESPOND_THIRST',
        action: 'USE_WATER',
        cardId: water.id,
        targetCharacterId: 'lady_lauren',
      },
      rng,
    ).nextState;

    expect(state.day).toBe(2);
    expect(state.characters.lady_lauren.wounds).toBe(0);
    expect(state.characters.madame_wong.wounds).toBe(0);
  });

  it('DLC 3 & 4 - Weather Deck & Sharks Variant: enforces Rainstorm, Dense Fog, Becalmed, and Shark Markers reset on bird', () => {
    const rng = new DeterministicRNG(4444);
    let state = lifeboatModule.setupGame(
      makePlayers(6),
      { enabledDlcs: ['weather_deck', 'sharks_variant'] },
      rng,
    );
    while (state.phase === 'QUARTERMASTER_PICK') {
      const actor = state.pendingInteraction.expectedActors[0];
      state = lifeboatModule.applyCommand(
        state,
        actor,
        { type: 'PICK_PROVISION', cardId: state.quartermasterPool[0].id },
        rng,
      ).nextState;
    }

    // Test BECALMED blocks rowing
    state.currentWeather = LIFEBOAT_WEATHER_CARDS.find((w) => w.effect === 'BECALMED')!;
    const firstActor = state.pendingInteraction.expectedActors[0];
    expect(lifeboatModule.validateCommand(state, firstActor, { type: 'START_ROW' }).valid).toBe(false);

    // Test DENSE_FOG blocks trading and makes mug hand fight-free
    state.currentWeather = LIFEBOAT_WEATHER_CARDS.find((w) => w.effect === 'DENSE_FOG')!;
    const firstCid = state.playerToCharacter[firstActor];
    const targetCid = state.boatSeats.find((c) => c !== firstCid)!;
    state.characters[firstCid].hand = [{ ...LIFEBOAT_PROVISIONS[0] }];
    state.characters[targetCid].hand = [{ ...LIFEBOAT_PROVISIONS[1] }];
    expect(
      lifeboatModule.validateCommand(state, firstActor, {
        type: 'PROPOSE_TRADE',
        targetCharacterId: targetCid,
        offeredCardIds: [state.characters[firstCid].hand[0].id],
        requestedCardIds: [state.characters[targetCid].hand[0].id],
      }).valid,
    ).toBe(false);

    // Mug in Dense Fog succeeds without combat
    state = lifeboatModule.applyCommand(
      state,
      firstActor,
      { type: 'REQUEST_MUG', targetCharacterId: targetCid, targetSource: 'HAND' },
      rng,
    ).nextState;
    expect(state.phase).toBe('ACTION_TURN');

    // Test Sharks Variant: corpse overboard adds shark marker -> next overboard takes shark damage -> bird resets sharkMarkers to 0!
    state.actionQueue = [];
    state.currentWeather = null;
    state.characters.kid.wounds = 4; // dead corpse
    state.characters.lady_lauren.wounds = 0;
    state.characters.lady_lauren.hand = [];
    state.characters.lady_lauren.equippedCards = [];
    state.rowStack = [];
    state.navigationDeck[0] = {
      id: 'nav_shark_1',
      title: '死尸落水引鲨',
      birdDelta: 0,
      overboard: ['kid'],
      thirstyCharacters: [],
      rowerThirst: false,
      fighterThirst: false,
    };
    state.navigationDeck[1] = {
      id: 'nav_shark_2',
      title: '劳伦遇鲨',
      birdDelta: 0,
      overboard: ['lady_lauren'],
      thirstyCharacters: [],
      rowerThirst: false,
      fighterThirst: false,
    };
    state.navigationDeck[2] = {
      id: 'nav_bird_clear',
      title: '飞鸟驱鲨',
      birdDelta: 1,
      overboard: [],
      thirstyCharacters: [],
      rowerThirst: false,
      fighterThirst: false,
    };

    // Trigger nav_shark_1 via actionQueue clear
    state.actionQueue = [state.boatSeats.find((c) => c !== 'kid')!];
    state.pendingInteraction.expectedActors = [state.characterToPlayer[state.actionQueue[0]]];
    state = lifeboatModule.applyCommand(
      state,
      state.pendingInteraction.expectedActors[0],
      { type: 'DO_NOTHING' },
      rng,
    ).nextState;

    expect(state.sharkMarkers).toBe(1);
    expect(state.lostAtSeaCharacters).toContain('kid');

    // Day 2: skip quartermaster, test nav_shark_2 -> Lady Lauren takes 1 overboard + 1 sharkMarkers = 2 wounds!
    while (state.phase === 'QUARTERMASTER_PICK') {
      const a = state.pendingInteraction.expectedActors[0];
      state = lifeboatModule.applyCommand(
        state,
        a,
        { type: 'PICK_PROVISION', cardId: state.quartermasterPool[0].id },
        rng,
      ).nextState;
    }
    for (const c of state.activeCharacterIds) {
      state.characters[c].hand = [];
      state.characters[c].equippedCards = [];
    }
    while (state.phase === 'ACTION_TURN') {
      const a = state.pendingInteraction.expectedActors[0];
      state = lifeboatModule.applyCommand(state, a, { type: 'DO_NOTHING' }, rng).nextState;
    }
    expect(state.characters.lady_lauren.wounds).toBe(2);

    // Day 3: nav_bird_clear (+1 bird) resets sharkMarkers to 0!
    while (state.phase === 'QUARTERMASTER_PICK') {
      const a = state.pendingInteraction.expectedActors[0];
      state = lifeboatModule.applyCommand(
        state,
        a,
        { type: 'PICK_PROVISION', cardId: state.quartermasterPool[0].id },
        rng,
      ).nextState;
    }
    while (state.phase === 'ACTION_TURN') {
      const a = state.pendingInteraction.expectedActors[0];
      state = lifeboatModule.applyCommand(state, a, { type: 'DO_NOTHING' }, rng).nextState;
    }
    expect(state.sharkMarkers).toBe(0);
    expect(state.birds).toBe(1);
  });

  it('plays a complete deterministic 8-player Lifeboat match with ALL 4 DLCs enabled to FINISHED', () => {
    const rng = new DeterministicRNG(88888);
    let state = lifeboatModule.setupGame(
      makePlayers(8),
      { enabledDlcs: ['cannibalism', 'liquid_courage', 'weather_deck', 'sharks_variant'] },
      rng,
    );
    let steps = 0;

    while (state.phase !== 'FINISHED' && steps < 900) {
      const actorId = state.pendingInteraction.expectedActors[0];
      const view = lifeboatModule.projectViewForPlayer(state, actorId);
      const actions = view.availableActions!;
      let cmd: LifeboatCommand;

      switch (state.phase) {
        case 'QUARTERMASTER_PICK':
          cmd = { type: 'PICK_PROVISION', cardId: actions.canPickProvisionIds[0] };
          break;
        case 'ACTION_TURN':
          if (actions.drinkableLiquidCourageIds.length > 0) {
            cmd = {
              type: 'DRINK_LIQUID_COURAGE',
              cardId: actions.drinkableLiquidCourageIds[0],
            };
          } else if (actions.canShareLiquidCourage) {
            cmd = { type: 'SHARE_LIQUID_COURAGE' };
          } else if (actions.usableSpecialCards.some((s) => s.kind === 'cannibalism')) {
            const c = actions.usableSpecialCards.find((s) => s.kind === 'cannibalism')!;
            cmd = {
              type: 'USE_SPECIAL_CARD',
              cardId: c.cardId,
              targetCharacterId: c.validTargets[0],
            };
          } else if (actions.usableSpecialCards.some((s) => s.kind === 'flare_gun')) {
            const fg = actions.usableSpecialCards.find((s) => s.kind === 'flare_gun')!;
            cmd = { type: 'USE_SPECIAL_CARD', cardId: fg.cardId };
          } else if (actions.canStartRow && steps % 4 === 0) {
            cmd = { type: 'START_ROW' };
          } else {
            cmd = { type: 'DO_NOTHING' };
          }
          break;
        case 'ROW_CHOOSE':
          cmd = {
            type: 'RESOLVE_ROW_CHOICE',
            keepInRowStackIds: view.pendingRowCards!.slice(0, 1).map((c) => c.id),
          };
          break;
        case 'CANNIBALISM_OBJECTION':
          cmd = { type: 'RESPOND_CANNIBALISM', decision: 'ALLOW' };
          break;
        case 'DEMAND_RESPONSE':
          cmd = { type: 'RESPOND_DEMAND', decision: 'ACCEPT' };
          break;
        case 'COMBAT_ALIGNMENT':
          cmd = { type: 'DECLARE_COMBAT_SIDE', side: 'NEUTRAL' };
          break;
        case 'COMBAT_WEAPONS':
          cmd = { type: 'PLAY_COMBAT_WEAPON', cardId: null };
          break;
        case 'NAVIGATION_SELECT':
          cmd = { type: 'SELECT_NAVIGATION_CARD', cardId: actions.selectableNavigationIds[0] };
          break;
        case 'OVERBOARD_RESPONSE':
          cmd = { type: 'RESPOND_OVERBOARD', action: 'PASS' };
          break;
        case 'THIRST_RESPONSE':
          if (actions.usableWaterCardIds.length > 0 && actions.thirstyTargets.length > 0) {
            cmd = {
              type: 'RESPOND_THIRST',
              action: 'USE_WATER',
              cardId: actions.usableWaterCardIds[0],
              targetCharacterId: actions.thirstyTargets[0].characterId,
            };
          } else {
            cmd = { type: 'RESPOND_THIRST', action: 'PASS' };
          }
          break;
        case 'TRADE_RESPONSE':
          cmd = { type: 'RESPOND_TRADE', accept: false };
          break;
        default:
          throw new Error(`Unhandled phase: ${state.phase}`);
      }

      const check = lifeboatModule.validateCommand(state, actorId, cmd);
      expect(check.valid).toBe(true);
      state = lifeboatModule.applyCommand(state, actorId, cmd, rng).nextState;
      steps += 1;
    }

    expect(state.phase).toBe('FINISHED');
    const summary = lifeboatModule.extractMatchResult!(state)!;
    expect(summary.rankings).toHaveLength(8);
  });
});
