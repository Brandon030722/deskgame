import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  LIFEBOAT_CHARACTERS,
  LIFEBOAT_NAVIGATION_CARDS,
  LIFEBOAT_PROVISIONS,
  type CharacterId,
  type LifeboatCommand,
} from '@deskgame/shared';
import { DeterministicRNG } from '../../../engine/rng.js';
import { lifeboatModule } from '../module.js';
import { calculateLifeboatScores } from '../scoring.js';
import { getCharacterStatus, type LifeboatFullState } from '../state.js';

function makePlayers(count: number) {
  return Array.from({ length: count }, (_, idx) => ({
    id: `p${idx + 1}`,
    name: `Friend ${idx + 1}`,
    seatIndex: idx,
  }));
}

function cardByKind(kind: string, index = 0) {
  const matches = LIFEBOAT_PROVISIONS.filter((c) => c.kind === kind);
  if (!matches[index]) {
    throw new Error(`Missing provision card kind=${kind} index=${index}`);
  }
  return { ...matches[index] };
}

function getAllPlayerIds(state: LifeboatFullState): string[] {
  return Object.keys(state.playerToCharacter);
}

describe('Lifeboat Game Module', () => {
  it('validates official component counts (6 characters, 42 provisions, 24 navigation)', () => {
    expect(LIFEBOAT_CHARACTERS).toHaveLength(6);
    expect(LIFEBOAT_PROVISIONS).toHaveLength(42);
    expect(LIFEBOAT_NAVIGATION_CARDS).toHaveLength(24);
    expect(LIFEBOAT_PROVISIONS.filter((c) => c.kind === 'water')).toHaveLength(16);
    expect(LIFEBOAT_PROVISIONS.filter((c) => c.kind === 'cash')).toHaveLength(6);
    expect(LIFEBOAT_PROVISIONS.filter((c) => c.kind === 'painting')).toHaveLength(3);
    expect(LIFEBOAT_PROVISIONS.filter((c) => c.kind === 'jewel')).toHaveLength(3);
    expect(LIFEBOAT_NAVIGATION_CARDS.filter((c) => c.birdDelta === 1)).toHaveLength(12);
    expect(LIFEBOAT_NAVIGATION_CARDS.filter((c) => c.birdDelta === -1)).toHaveLength(2);
  });

  it('enforces pure-functional rule: no Math.random, Date, timers, or db imports in games/', () => {
    const thisDir = path.dirname(fileURLToPath(import.meta.url));
    const gamesDir = path.resolve(thisDir, '../..');
    const filesToCheck: string[] = [];

    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          if (entry.name !== '__tests__') walk(full);
        } else if (entry.name.endsWith('.ts')) {
          filesToCheck.push(full);
        }
      }
    };
    walk(gamesDir);

    expect(filesToCheck.length).toBeGreaterThan(4);
    for (const file of filesToCheck) {
      const content = fs.readFileSync(file, 'utf8');
      expect(content).not.toMatch(/Math\.random\s*\(/);
      expect(content).not.toMatch(/\bDate\.now\s*\(/);
      expect(content).not.toMatch(/\bnew\s+Date\b/);
      expect(content).not.toMatch(/\bsetTimeout\b/);
      expect(content).not.toMatch(/\bsetInterval\b/);
      expect(content).not.toMatch(/node:sqlite/);
    }
  });

  it('sets up 4, 5, and 6 player games properly and isolates private love/hate/hands', () => {
    const rng = new DeterministicRNG(111);
    const s4 = lifeboatModule.setupGame(makePlayers(4), {}, rng);
    expect(s4.activeCharacterIds).toHaveLength(4);
    expect(s4.boatSeats).toHaveLength(4);
    expect(s4.provisionsDeck).toHaveLength(42 - 4 - 4); // 4 initial hands + 4 quartermaster pool
    expect(s4.phase).toBe('QUARTERMASTER_PICK');

    const s6 = lifeboatModule.setupGame(makePlayers(6), {}, rng);
    expect(s6.activeCharacterIds).toHaveLength(6);
    expect(s6.provisionsDeck).toHaveLength(42 - 6 - 6);

    const activeActor = s6.pendingInteraction.expectedActors[0];
    const otherActor = getAllPlayerIds(s6).find((id) => id !== activeActor)!;
    const viewActive = lifeboatModule.projectViewForPlayer(s6, activeActor);
    const viewOther = lifeboatModule.projectViewForPlayer(s6, otherActor);
    const viewSpec = lifeboatModule.projectViewForSpectator(s6);

    // Active quartermaster picker sees pool; others and spectators see null
    expect(viewActive.quartermasterPool).toHaveLength(6);
    expect(viewOther.quartermasterPool).toBeNull();
    expect(viewSpec.quartermasterPool).toBeNull();

    // Everyone sees only their own love/hate/hand before FINISHED
    for (const char of viewOther.characters) {
      if (char.playerId === otherActor) {
        expect(char.loveTarget).not.toBeNull();
        expect(char.hateTarget).not.toBeNull();
        expect(char.hand).toHaveLength(1);
      } else {
        expect(char.loveTarget).toBeNull();
        expect(char.hateTarget).toBeNull();
        expect(char.hand).toBeNull();
      }
    }
    expect(viewSpec.characters.every((c) => c.loveTarget === null && c.hand === null)).toBe(true);
  });

  it('supports Quartermaster pass-down, Kid pickpocket without fight, and unconscious looting without fight', () => {
    const rng = new DeterministicRNG(222);
    let state = lifeboatModule.setupGame(makePlayers(6), {}, rng);

    // Complete Quartermaster round
    while (state.phase === 'QUARTERMASTER_PICK') {
      const actor = state.pendingInteraction.expectedActors[0];
      const poolId = state.quartermasterPool[0].id;
      state = lifeboatModule.applyCommand(state, actor, { type: 'PICK_PROVISION', cardId: poolId }, rng)
        .nextState;
    }
    expect(state.phase).toBe('ACTION_TURN');

    // Force Kid to be first in actionQueue for pickpocket test
    const kidPlayer = state.characterToPlayer.kid;
    const matePlayer = state.characterToPlayer.first_mate;
    state.actionQueue = ['kid', 'first_mate', 'lady_lauren'];
    state.pendingInteraction = {
      phase: 'ACTION_TURN',
      expectedActors: [kidPlayer],
      kind: 'TURN_ACTION',
      context: { day: 1, actorCharacterId: 'kid' },
    };

    const mateHandBefore = state.characters.first_mate.hand.length;
    const kidHandBefore = state.characters.kid.hand.length;

    // Kid steals from First Mate's hand -> NO DEMAND_RESPONSE / NO COMBAT!
    const mugRes = lifeboatModule.applyCommand(
      state,
      kidPlayer,
      { type: 'REQUEST_MUG', targetCharacterId: 'first_mate', targetSource: 'HAND' },
      rng,
    );
    state = mugRes.nextState;
    expect(state.phase).toBe('ACTION_TURN');
    expect(state.characters.kid.hand).toHaveLength(kidHandBefore + 1);
    expect(state.characters.first_mate.hand).toHaveLength(mateHandBefore - 1);
    expect(mugRes.events.some((e) => e.type === 'MUG_SUCCEEDED')).toBe(true);

    // Make Captain unconscious (wounds === size 7) -> First Mate swaps seats without fight!
    state.characters.captain.wounds = 7;
    expect(getCharacterStatus(state.characters.captain)).toBe('UNCONSCIOUS');
    const swapRes = lifeboatModule.applyCommand(
      state,
      matePlayer,
      { type: 'REQUEST_SEAT_CHANGE', targetCharacterId: 'captain' },
      rng,
    );
    state = swapRes.nextState;
    expect(state.phase).toBe('ACTION_TURN');
    expect(swapRes.events.some((e) => e.type === 'SEAT_CHANGED')).toBe(true);
  });

  it('resolves full combat: refusal -> alignment -> weapons (+8 flare gun) -> tie goes to defender', () => {
    const rng = new DeterministicRNG(333);
    let state = lifeboatModule.setupGame(makePlayers(4), {}, rng);
    while (state.phase === 'QUARTERMASTER_PICK') {
      const actor = state.pendingInteraction.expectedActors[0];
      state = lifeboatModule.applyCommand(
        state,
        actor,
        { type: 'PICK_PROVISION', cardId: state.quartermasterPool[0].id },
        rng,
      ).nextState;
    }

    // Arrange deterministic seats and weapons
    const [c0, c1, c2, c3] = state.boatSeats;
    state.actionQueue = [c0, c1, c2, c3];
    state.pendingInteraction.expectedActors = [state.characterToPlayer[c0]];

    // Give c0 flare_gun (+8) AND gaffing_hook (+4) equipped so c0 easily overwhelms c1 + c2
    for (const cid of state.activeCharacterIds) {
      state.characters[cid].hand = [cardByKind('water')];
      state.characters[cid].equippedCards = [];
    }
    const flare = cardByKind('flare_gun');
    state.characters[c0].hand.push(flare);
    state.characters[c0].equippedCards.push(cardByKind('gaffing_hook'));

    // c0 demands seat change with c1
    state = lifeboatModule.applyCommand(
      state,
      state.characterToPlayer[c0],
      { type: 'REQUEST_SEAT_CHANGE', targetCharacterId: c1 },
      rng,
    ).nextState;
    expect(state.phase).toBe('DEMAND_RESPONSE');
    expect(state.pendingInteraction.expectedActors).toEqual([state.characterToPlayer[c1]]);

    // c1 chooses FIGHT
    state = lifeboatModule.applyCommand(
      state,
      state.characterToPlayer[c1],
      { type: 'RESPOND_DEMAND', decision: 'FIGHT' },
      rng,
    ).nextState;
    expect(state.phase).toBe('COMBAT_ALIGNMENT');

    // c2 supports DEFENDER, c3 stays NEUTRAL
    state = lifeboatModule.applyCommand(
      state,
      state.characterToPlayer[c2],
      { type: 'DECLARE_COMBAT_SIDE', side: 'DEFENDER' },
      rng,
    ).nextState;
    state = lifeboatModule.applyCommand(
      state,
      state.characterToPlayer[c3],
      { type: 'DECLARE_COMBAT_SIDE', side: 'NEUTRAL' },
      rng,
    ).nextState;

    // Now COMBAT_WEAPONS for c0 (only participant with a weapon in hand)
    expect(state.phase).toBe('COMBAT_WEAPONS');
    const preSeatIdx0 = state.boatSeats.indexOf(c0);
    const preSeatIdx1 = state.boatSeats.indexOf(c1);

    const combatRes = lifeboatModule.applyCommand(
      state,
      state.characterToPlayer[c0],
      { type: 'PLAY_COMBAT_WEAPON', cardId: flare.id },
      rng,
    );
    state = combatRes.nextState;

    // With +8 flare gun, c0 easily beats c1 + c2 -> attacker wins, seats swap, c1 & c2 take 1 wound, flare gun discarded!
    const resolvedEvent = combatRes.events.find((e) => e.type === 'COMBAT_RESOLVED');
    expect(resolvedEvent).toBeDefined();
    if (resolvedEvent?.type === 'COMBAT_RESOLVED') {
      expect(resolvedEvent.winnerSide).toBe('ATTACKER');
    }
    expect(state.boatSeats.indexOf(c0)).toBe(preSeatIdx1);
    expect(state.boatSeats.indexOf(c1)).toBe(preSeatIdx0);
    expect(state.characters[c1].wounds).toBe(1);
    expect(state.characters[c2].wounds).toBe(1);
    expect(state.characters[c3].wounds).toBe(0);
    expect(state.characters[c0].foughtThisTurn).toBe(true);
    expect(state.characters[c1].foughtThisTurn).toBe(true);
    expect(state.characters[c2].foughtThisTurn).toBe(true);
    expect(state.characters[c3].foughtThisTurn).toBe(false);
    // Single-use flare gun must be discarded after combat
    expect(state.characters[c0].equippedCards.some((c) => c.id === flare.id)).toBe(false);
    expect(state.discardPile.some((c) => c.id === flare.id)).toBe(true);

    // Now test TIE goes to DEFENDER: give c1 and c2 equal size scenario
    const tieState = structuredClone(state);
    tieState.phase = 'COMBAT_ALIGNMENT';
    tieState.actionQueue = ['lady_lauren'];
    // Pick two active characters with sizes known, or force tie via weapon
    const [aId, dId] = tieState.activeCharacterIds;
    tieState.characters[aId].wounds = 0;
    tieState.characters[dId].wounds = 0;
    tieState.characters[aId].hand = [];
    tieState.characters[dId].hand = [];
    tieState.characters[aId].equippedCards = [];
    tieState.characters[dId].equippedCards = [];
    const diff = LIFEBOAT_CHARACTERS.find((c) => c.id === dId)!.size -
      LIFEBOAT_CHARACTERS.find((c) => c.id === aId)!.size;
    if (diff > 0) {
      tieState.characters[aId].equippedCards = [
        {
          id: 'mock_eq',
          kind: 'oar',
          name: 'mock',
          combatBonus: diff,
          treasurePoints: 0,
          canEquip: true,
          singleUseInCombat: false,
          description: '',
        },
      ];
    } else if (diff < 0) {
      tieState.characters[dId].equippedCards = [
        {
          id: 'mock_eq',
          kind: 'oar',
          name: 'mock',
          combatBonus: -diff,
          treasurePoints: 0,
          canEquip: true,
          singleUseInCombat: false,
          description: '',
        },
      ];
    }
    const rest = tieState.boatSeats.filter((id) => id !== aId && id !== dId);
    tieState.activeCombat = {
      reason: 'SEAT_CHANGE',
      attacker: aId,
      defender: dId,
      alignmentQueue: [rest[0]],
      attackerSupporters: [],
      defenderSupporters: [],
      neutralCharacters: rest.slice(1),
      weaponQueue: [],
      playedWeapons: [],
    };
    tieState.pendingInteraction = {
      phase: 'COMBAT_ALIGNMENT',
      expectedActors: [tieState.characterToPlayer[rest[0]]],
      kind: 'DIRECT_RESPONSE',
      context: {},
    };
    const tieRes = lifeboatModule.applyCommand(
      tieState,
      tieState.characterToPlayer[rest[0]],
      { type: 'DECLARE_COMBAT_SIDE', side: 'NEUTRAL' },
      rng,
    );
    const tieEvent = tieRes.events.find((e) => e.type === 'COMBAT_RESOLVED');
    if (tieEvent?.type === 'COMBAT_RESOLVED') {
      expect(tieEvent.attackerStrength).toBe(tieEvent.defenderStrength);
      expect(tieEvent.winnerSide).toBe('DEFENDER');
    }
    expect(tieRes.nextState.characters[aId].wounds).toBe(1);
    expect(tieRes.nextState.characters[dId].wounds).toBe(0);
  });

  it('handles Frenchy swimmer, Chum shark damage, Life Preserver saving unconscious, Parasol & Medical Kit', () => {
    const rng = new DeterministicRNG(444);
    let state = lifeboatModule.setupGame(makePlayers(6), {}, rng);
    while (state.phase === 'QUARTERMASTER_PICK') {
      const actor = state.pendingInteraction.expectedActors[0];
      state = lifeboatModule.applyCommand(
        state,
        actor,
        { type: 'PICK_PROVISION', cardId: state.quartermasterPool[0].id },
        rng,
      ).nextState;
    }

    // Test Medical Kit waking up an unconscious Captain, and Parasol reducing thirst
    state.characters.captain.wounds = 7; // size 7 -> UNCONSCIOUS
    expect(getCharacterStatus(state.characters.captain)).toBe('UNCONSCIOUS');
    const medKit = cardByKind('medical_kit');
    const parasol = cardByKind('parasol');
    state.characters.lady_lauren.hand = [medKit, parasol];
    state.actionQueue = ['lady_lauren', 'sir_stephen'];
    state.pendingInteraction.expectedActors = [state.characterToPlayer.lady_lauren];

    state = lifeboatModule.applyCommand(
      state,
      state.characterToPlayer.lady_lauren,
      { type: 'USE_SPECIAL_CARD', cardId: medKit.id, targetCharacterId: 'captain' },
      rng,
    ).nextState;
    expect(state.characters.captain.wounds).toBe(6);
    expect(getCharacterStatus(state.characters.captain)).toBe('CONSCIOUS');

    // Sir Stephen passes, advance to navigation with overboard Frenchy + unconscious Kid + Chum + Life Preserver!
    state.actionQueue = [];
    state.characters.kid.wounds = 3; // Kid size 3 -> UNCONSCIOUS!
    expect(getCharacterStatus(state.characters.kid)).toBe('UNCONSCIOUS');
    const preserver = cardByKind('life_preserver');
    const chum = cardByKind('bucket_of_chum');
    state.characters.lady_lauren.hand = [preserver];
    state.characters.sir_stephen.hand = [chum];
    for (const cid of state.activeCharacterIds) {
      if (cid !== 'lady_lauren' && cid !== 'sir_stephen') {
        state.characters[cid].hand = [];
      }
      state.characters[cid].equippedCards = [];
    }

    // Set next navigation card: Frenchy & Kid go overboard, no birds, no thirst
    state.rowStack = [];
    state.navigationDeck[0] = {
      id: 'test_nav_ob',
      title: '测试落水',
      birdDelta: 0,
      overboard: ['frenchy', 'kid'],
      thirstyCharacters: [],
      rowerThirst: false,
      fighterThirst: false,
    };

    // Trigger navigation via sir_stephen DO_NOTHING
    state.actionQueue = ['sir_stephen'];
    state.pendingInteraction.expectedActors = [state.characterToPlayer.sir_stephen];
    state = lifeboatModule.applyCommand(
      state,
      state.characterToPlayer.sir_stephen,
      { type: 'DO_NOTHING' },
      rng,
    ).nextState;

    expect(state.phase).toBe('OVERBOARD_RESPONSE');
    // Lady Lauren throws Life Preserver to unconscious Kid!
    state = lifeboatModule.applyCommand(
      state,
      state.characterToPlayer.lady_lauren,
      {
        type: 'RESPOND_OVERBOARD',
        action: 'THROW_LIFE_PRESERVER',
        cardId: preserver.id,
        targetCharacterId: 'kid',
      },
      rng,
    ).nextState;

    // Sir Stephen plays Bucket of Chum -> both Frenchy and Kid take 1 shark wound!
    // Kid was at 3 wounds (size 3) -> +1 shark wound => 4 (> 3) => Kid dies in water!
    // Frenchy was at 0 wounds -> immune to overboard, but takes 1 shark wound => 1 wound, survives!
    state = lifeboatModule.applyCommand(
      state,
      state.characterToPlayer.sir_stephen,
      { type: 'RESPOND_OVERBOARD', action: 'PLAY_CHUM', cardId: chum.id },
      rng,
    ).nextState;

    expect(state.characters.frenchy.wounds).toBe(1);
    expect(state.characters.frenchy.inBoat).toBe(true);
    expect(getCharacterStatus(state.characters.kid)).toBe('DEAD');
    expect(state.characters.kid.inBoat).toBe(false);
    expect(state.lostAtSeaCharacters).toContain('kid');
  });

  it('scores all special identities accurately (Narcissist, Psychopath, Both, Ambivalent, Character Treasure Multipliers)', () => {
    const rng = new DeterministicRNG(555);
    const state = lifeboatModule.setupGame(makePlayers(6), {}, rng);

    // Clear all cards and wounds first
    for (const cid of state.activeCharacterIds) {
      state.characters[cid].wounds = 0;
      state.characters[cid].inBoat = true;
      state.characters[cid].hand = [];
      state.characters[cid].equippedCards = [];
    }

    // 1. Lady Lauren: Narcissist (loves self -> 8*2=16), hates Kid (alive -> 0), holds 2 jewels (base 4 * 2 = 8) => 24
    state.characters.lady_lauren.loveTarget = 'lady_lauren';
    state.characters.lady_lauren.hateTarget = 'kid';
    state.characters.lady_lauren.hand = [cardByKind('jewel', 0), cardByKind('jewel', 1)];

    // 2. Sir Stephen: Psychopath (hates self -> survival 0), loves Frenchy (dead -> 0), holds 2pt painting (2*2=4).
    // Suppose Frenchy (size 6) and First Mate (size 8) are dead (Frenchy lost at sea, First Mate corpse in boat).
    state.characters.sir_stephen.loveTarget = 'frenchy';
    state.characters.sir_stephen.hateTarget = 'sir_stephen';
    state.characters.sir_stephen.hand = [cardByKind('painting', 0)]; // 2pt painting * 2 = 4

    // 3. Captain: Both Narcissist & Psychopath (loves self AND hates self -> survival ONCE = 5, plus dead others 6+8=14), holds 3 cash (3*2=6) => 25
    state.characters.captain.loveTarget = 'captain';
    state.characters.captain.hateTarget = 'captain';
    state.characters.captain.hand = [
      cardByKind('cash', 0),
      cardByKind('cash', 1),
      cardByKind('cash', 2),
    ];

    // 4. First Mate: Dead corpse in boat (wounds=9 > 8, inBoat=true), holds 1 painting (3pt) -> survival 0, treasure 3!
    // Loves Kid (alive -> +9), hates Kid (Ambivalent -> +0 since alive) => 12
    state.characters.first_mate.wounds = 9;
    state.characters.first_mate.inBoat = true;
    state.characters.first_mate.hand = [cardByKind('painting', 1)];
    state.characters.first_mate.loveTarget = 'kid';
    state.characters.first_mate.hateTarget = 'kid';

    // 5. Frenchy: Dead and lost at sea (wounds=7 > 6, inBoat=false), holds 1 cash in hand (lost at sea => 0 treasure!)
    state.characters.frenchy.wounds = 7;
    state.characters.frenchy.inBoat = false;
    state.characters.frenchy.hand = [cardByKind('cash', 3)];
    state.characters.frenchy.loveTarget = 'captain';
    state.characters.frenchy.hateTarget = 'first_mate';

    // 6. Kid: Alive (9), loves Sir Stephen (alive 7), hates Frenchy (dead 6) => 22
    state.characters.kid.loveTarget = 'sir_stephen';
    state.characters.kid.hateTarget = 'frenchy';

    const scores = Object.fromEntries(
      calculateLifeboatScores(state).map((s) => [s.characterId, s]),
    );

    expect(scores.lady_lauren.totalScore).toBe(16 + 8 + 0 + 0);
    expect(scores.sir_stephen.totalScore).toBe(0 + 4 + 0 + (6 + 8));
    expect(scores.captain.totalScore).toBe(5 + 6 + 0 + (6 + 8));
    expect(scores.first_mate.totalScore).toBe(0 + 3 + 9 + 0);
    expect(scores.frenchy.totalScore).toBe(0 + 0 + 5 + 8);
    expect(scores.kid.totalScore).toBe(9 + 0 + 7 + 6);
  });

  it('plays a complete deterministic 5-player Lifeboat game to 4 birds FINISHED', () => {
    const rng = new DeterministicRNG(7777);
    let state = lifeboatModule.setupGame(makePlayers(5), {}, rng);
    let steps = 0;

    while (state.phase !== 'FINISHED' && steps < 600) {
      const actorId = state.pendingInteraction.expectedActors[0];
      const view = lifeboatModule.projectViewForPlayer(state, actorId);
      const actions = view.availableActions!;
      let cmd: LifeboatCommand;

      switch (state.phase) {
        case 'QUARTERMASTER_PICK':
          cmd = { type: 'PICK_PROVISION', cardId: actions.canPickProvisionIds[0] };
          break;
        case 'ACTION_TURN':
          if (actions.usableSpecialCards.some((s) => s.kind === 'flare_gun')) {
            const fg = actions.usableSpecialCards.find((s) => s.kind === 'flare_gun')!;
            cmd = { type: 'USE_SPECIAL_CARD', cardId: fg.cardId };
          } else if (actions.canStartRow && steps % 3 === 0) {
            cmd = { type: 'START_ROW' };
          } else if (actions.changeableSeatTargets.length > 0 && steps % 7 === 0) {
            cmd = { type: 'REQUEST_SEAT_CHANGE', targetCharacterId: actions.changeableSeatTargets[0] };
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
        case 'DEMAND_RESPONSE':
          cmd = { type: 'RESPOND_DEMAND', decision: steps % 2 === 0 ? 'FIGHT' : 'ACCEPT' };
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
    expect(state.winnerIds.length).toBeGreaterThanOrEqual(1);
    const summary = lifeboatModule.extractMatchResult!(state)!;
    expect(summary.rankings).toHaveLength(5);

    // At FINISHED, private love/hate/hands are revealed to everyone
    const endView = lifeboatModule.projectViewForSpectator(state);
    expect(endView.characters.every((c) => c.loveTarget !== null && c.hateTarget !== null)).toBe(true);
  });
});
