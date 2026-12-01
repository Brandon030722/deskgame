import {
  ErrorCode,
  LIFEBOAT_CANNIBALISM_NAVIGATION,
  LIFEBOAT_CANNIBALISM_PROVISIONS,
  LIFEBOAT_CHARACTERS,
  LIFEBOAT_CHARACTER_BY_ID,
  LIFEBOAT_DLC_CHARACTERS,
  LIFEBOAT_DLC_IDS,
  LIFEBOAT_DLCS,
  LIFEBOAT_LIQUID_COURAGE_NAVIGATION,
  LIFEBOAT_LIQUID_COURAGE_PROVISIONS,
  LIFEBOAT_NAVIGATION_CARDS,
  LIFEBOAT_PROVISIONS,
  LIFEBOAT_WEATHER_CARDS,
  LifeboatCommandSchema,
  type CharacterId,
  type LifeboatAvailableActions,
  type LifeboatCommand,
  type LifeboatDlcId,
  type LifeboatDomainEvent,
  type LifeboatPlayerView,
  type MatchSummary,
  type NavigationCard,
  type ProvisionCard,
} from '@deskgame/shared';
import type {
  ApplyResult,
  GamePlayerSetup,
  IGameModule,
  SeededRNG,
  ValidationResult,
} from '../../engine/types.js';
import { computeCombatSideStrengths, isWeaponCard } from './combat.js';
import {
  buildLifeboatMatchSummary,
  calculateLifeboatScores,
  determineLifeboatWinners,
} from './scoring.js';
import {
  getCharacterStatus,
  isCharacterAlive,
  isCharacterConscious,
  type LifeboatCharacterState,
  type LifeboatFullState,
} from './state.js';

function fail(errorCode: string, errorMessage: string): ValidationResult {
  return { valid: false, errorCode, errorMessage };
}

function getPlayerCharacter(
  state: Readonly<LifeboatFullState>,
  playerId: string,
): LifeboatCharacterState | null {
  const cid = state.playerToCharacter[playerId];
  if (!cid) return null;
  return state.characters[cid] ?? null;
}

function removeCardFromHandOrEquipped(
  char: LifeboatCharacterState,
  cardId: string,
): { card: ProvisionCard; from: 'HAND' | 'EQUIPPED' } | null {
  const hIdx = char.hand.findIndex((c) => c.id === cardId);
  if (hIdx !== -1) {
    const [card] = char.hand.splice(hIdx, 1);
    return { card, from: 'HAND' };
  }
  const eIdx = char.equippedCards.findIndex((c) => c.id === cardId);
  if (eIdx !== -1) {
    const [card] = char.equippedCards.splice(eIdx, 1);
    return { card, from: 'EQUIPPED' };
  }
  return null;
}

function hasCardInHandOrEquipped(
  char: Readonly<LifeboatCharacterState>,
  cardId: string,
): ProvisionCard | null {
  return (
    char.hand.find((c) => c.id === cardId) ??
    char.equippedCards.find((c) => c.id === cardId) ??
    null
  );
}

function anyOtherCharacterDrank(
  state: Readonly<LifeboatFullState>,
  myCharId: CharacterId,
): boolean {
  return state.activeCharacterIds.some(
    (cid) => cid !== myCharId && state.characters[cid].drankThisTurn,
  );
}

function canMadameWongShareDrink(
  state: Readonly<LifeboatFullState>,
  char: Readonly<LifeboatCharacterState>,
): boolean {
  return (
    char.characterId === 'madame_wong' &&
    isCharacterConscious(char) &&
    !char.drankThisTurn &&
    anyOtherCharacterDrank(state, 'madame_wong')
  );
}

function getConsciousWaterResponders(state: Readonly<LifeboatFullState>): CharacterId[] {
  return state.boatSeats.filter((cid) => {
    const c = state.characters[cid];
    if (!isCharacterConscious(c)) return false;
    return (
      c.hand.some((card) => card.kind === 'water') ||
      c.equippedCards.some((card) => card.kind === 'water')
    );
  });
}

function getOverboardResponders(
  state: Readonly<LifeboatFullState>,
  inWater: readonly CharacterId[],
): CharacterId[] {
  const inWaterMissingPreserver = inWater.some(
    (cid) => !state.characters[cid].equippedCards.some((c) => c.kind === 'life_preserver'),
  );
  const candidates = [...state.boatSeats];
  for (const cid of inWater) {
    if (!candidates.includes(cid)) candidates.push(cid);
  }
  return candidates.filter((cid) => {
    const c = state.characters[cid];
    if (getCharacterStatus(c) !== 'CONSCIOUS') return false;
    if (!c.inBoat && !inWater.includes(cid)) return false;
    const hasPreserver =
      inWaterMissingPreserver && c.hand.some((card) => card.kind === 'life_preserver');
    const hasChum =
      c.inBoat &&
      (c.hand.some((card) => card.kind === 'bucket_of_chum') ||
        c.equippedCards.some((card) => card.kind === 'bucket_of_chum'));
    return hasPreserver || hasChum;
  });
}

function finishGame(next: LifeboatFullState, events: LifeboatDomainEvent[]): void {
  next.phase = 'FINISHED';
  next.pendingTrade = null;
  next.pendingRow = null;
  next.pendingDemand = null;
  next.pendingCannibalism = null;
  next.activeCombat = null;
  next.pendingOverboard = null;
  next.pendingThirst = null;

  const scores = calculateLifeboatScores(next);
  next.winnerIds = determineLifeboatWinners(scores);
  next.pendingInteraction = {
    phase: 'FINISHED',
    expectedActors: [],
    kind: 'TURN_ACTION',
    context: { winnerIds: next.winnerIds, birds: next.birds },
  };
  events.push({ type: 'GAME_FINISHED', winnerIds: next.winnerIds, totalBirds: next.birds });
}

function finishDay(next: LifeboatFullState, events: LifeboatDomainEvent[]): void {
  if (next.activeNavigationCard) {
    next.navigationDeck.push(next.activeNavigationCard);
    next.activeNavigationCard = null;
  }
  if (next.currentWeather) {
    next.weatherDeck.push(next.currentWeather);
    next.currentWeather = null;
  }

  for (const cid of next.activeCharacterIds) {
    next.characters[cid].rowedThisTurn = false;
    next.characters[cid].foughtThisTurn = false;
    next.characters[cid].drankThisTurn = false;
  }

  const anyAlive = next.activeCharacterIds.some((cid) => isCharacterAlive(next.characters[cid]));
  if (!anyAlive) {
    finishGame(next, events);
    return;
  }

  next.day += 1;
  startDay(next, events);
}

function applyRemainingThirst(next: LifeboatFullState, events: LifeboatDomainEvent[]): void {
  const thirst = next.pendingThirst;
  next.pendingThirst = null;
  if (thirst) {
    for (const item of thirst.queue) {
      if (item.remainingThirst <= 0) continue;
      const char = next.characters[item.characterId];
      if (!char.inBoat || !isCharacterAlive(char)) continue;
      const prevStatus = getCharacterStatus(char);
      char.wounds += item.remainingThirst;
      events.push({
        type: 'CHARACTER_DAMAGED',
        characterId: item.characterId,
        amount: item.remainingThirst,
        source: 'THIRST',
      });
      const newStatus = getCharacterStatus(char);
      if (newStatus !== prevStatus) {
        events.push({
          type: 'CHARACTER_STATUS_CHANGED',
          characterId: item.characterId,
          status: newStatus,
          inBoat: char.inBoat,
        });
      }
    }
  }
  finishDay(next, events);
}

function startThirstResolution(
  next: LifeboatFullState,
  card: NavigationCard,
  events: LifeboatDomainEvent[],
): void {
  if (next.currentWeather?.effect === 'RAINSTORM') {
    finishDay(next, events);
    return;
  }

  const isHeatwave = next.currentWeather?.effect === 'HEATWAVE';
  const queue: Array<{ characterId: CharacterId; remainingThirst: number }> = [];
  for (const cid of next.boatSeats) {
    const char = next.characters[cid];
    if (!char.inBoat || !isCharacterAlive(char)) continue;
    let thirstCount = 0;
    if (card.rowerThirst && char.rowedThisTurn) thirstCount += 1;
    if (card.fighterThirst && char.foughtThisTurn) thirstCount += 1;
    if (card.thirstyCharacters.includes(cid)) thirstCount += 1;
    if (char.drankThisTurn) thirstCount += 1;
    if (isHeatwave) thirstCount += 1;
    if (char.equippedCards.some((c) => c.kind === 'parasol')) {
      thirstCount = Math.max(0, thirstCount - 1);
    }
    if (thirstCount > 0) {
      queue.push({ characterId: cid, remainingThirst: thirstCount });
    }
  }

  if (queue.length === 0) {
    finishDay(next, events);
    return;
  }

  const responderQueue = getConsciousWaterResponders(next);
  if (responderQueue.length === 0) {
    next.pendingThirst = { queue, responderQueue: [] };
    applyRemainingThirst(next, events);
    return;
  }

  next.pendingThirst = { queue, responderQueue };
  next.phase = 'THIRST_RESPONSE';
  next.pendingInteraction = {
    phase: 'THIRST_RESPONSE',
    expectedActors: [next.characterToPlayer[responderQueue[0]]],
    kind: 'DIRECT_RESPONSE',
    context: { responderCharacterId: responderQueue[0] },
  };
}

function resolveOverboardEffects(next: LifeboatFullState, events: LifeboatDomainEvent[]): void {
  const ob = next.pendingOverboard!;
  next.pendingOverboard = null;
  const hasSharksVariant = next.enabledDlcs.includes('sharks_variant');
  const isIcyGale = next.currentWeather?.effect === 'ICY_GALE';
  const weatherShark = next.currentWeather?.effect === 'SHARKS_CIRCLING' ? 1 : 0;

  for (const cid of ob.inWaterCharacters) {
    const char = next.characters[cid];
    const def = LIFEBOAT_CHARACTER_BY_ID[cid];
    const hasPreserver = char.equippedCards.some((c) => c.kind === 'life_preserver');
    const prevStatus = getCharacterStatus(char);

    if (prevStatus === 'UNCONSCIOUS' && !hasPreserver) {
      const needed = def.size + 1 - char.wounds;
      char.wounds = def.size + 1;
      events.push({
        type: 'CHARACTER_DAMAGED',
        characterId: cid,
        amount: needed,
        source: 'OVERBOARD_UNCONSCIOUS',
      });
    } else if (cid !== 'frenchy' && !hasPreserver) {
      const drownDmg = 1 + (isIcyGale ? 1 : 0);
      char.wounds += drownDmg;
      events.push({
        type: 'CHARACTER_DAMAGED',
        characterId: cid,
        amount: drownDmg,
        source: 'OVERBOARD',
      });
    }

    const totalSharkDamage =
      (hasSharksVariant ? next.sharkMarkers : ob.chumTriggers) + weatherShark;
    if (totalSharkDamage > 0 && isCharacterAlive(char)) {
      char.wounds += totalSharkDamage;
      events.push({
        type: 'CHARACTER_DAMAGED',
        characterId: cid,
        amount: totalSharkDamage,
        source: 'SHARK_CHUM',
      });
    }

    const finalStatus = getCharacterStatus(char);
    if (finalStatus === 'DEAD') {
      next.boatSeats = next.boatSeats.filter((seatCid) => seatCid !== cid);
      next.lostAtSeaCharacters.push(cid);
      next.discardPile.push(...char.hand, ...char.equippedCards);
      char.hand = [];
      char.equippedCards = [];
      char.inBoat = false;
      if (hasSharksVariant) {
        next.sharkMarkers += 1;
        events.push({ type: 'SHARK_MARKERS_UPDATED', sharkMarkers: next.sharkMarkers });
      }
      events.push({
        type: 'CHARACTER_STATUS_CHANGED',
        characterId: cid,
        status: 'DEAD',
        inBoat: false,
      });
    } else {
      char.inBoat = true;
      events.push({
        type: 'CHARACTER_STATUS_CHANGED',
        characterId: cid,
        status: finalStatus,
        inBoat: true,
      });
    }
  }

  startThirstResolution(next, next.activeNavigationCard!, events);
}

function resolveNavigationCard(
  next: LifeboatFullState,
  card: NavigationCard,
  events: LifeboatDomainEvent[],
): void {
  next.activeNavigationCard = card;
  let birdDelta: number = card.birdDelta;
  if (birdDelta > 0 && next.currentWeather?.effect === 'TAILWIND') {
    birdDelta += 1;
  }
  next.birds = Math.max(0, next.birds + birdDelta);
  if (card.birdDelta > 0 && next.enabledDlcs.includes('sharks_variant') && next.sharkMarkers > 0) {
    next.sharkMarkers = 0;
    events.push({ type: 'SHARK_MARKERS_UPDATED', sharkMarkers: 0 });
  }
  events.push({ type: 'NAVIGATION_REVEALED', card, totalBirds: next.birds });

  if (next.birds >= 4) {
    finishGame(next, events);
    return;
  }

  const hasSharksVariant = next.enabledDlcs.includes('sharks_variant');
  let overboardTargets: CharacterId[] = [];
  if (next.currentWeather?.effect !== 'CALM_WATERS') {
    const rawSet = new Set<CharacterId>(
      card.overboard.filter((cid) => next.characters[cid]?.inBoat),
    );
    if (next.currentWeather?.effect === 'ROUGH_SEAS') {
      for (const cid of next.boatSeats) {
        if (next.characters[cid].rowedThisTurn) {
          rawSet.add(cid);
        }
      }
    }
    overboardTargets = Array.from(rawSet);
  }

  const inWater: CharacterId[] = [];
  let chumTriggers = 0;

  for (const cid of overboardTargets) {
    const char = next.characters[cid];
    events.push({ type: 'CHARACTER_OVERBOARD', characterId: cid });

    if (!isCharacterAlive(char)) {
      next.boatSeats = next.boatSeats.filter((s) => s !== cid);
      next.lostAtSeaCharacters.push(cid);
      next.discardPile.push(...char.hand, ...char.equippedCards);
      char.hand = [];
      char.equippedCards = [];
      char.inBoat = false;
      if (hasSharksVariant) {
        next.sharkMarkers += 1;
        events.push({ type: 'SHARK_MARKERS_UPDATED', sharkMarkers: next.sharkMarkers });
      }
      events.push({
        type: 'CHARACTER_STATUS_CHANGED',
        characterId: cid,
        status: 'DEAD',
        inBoat: false,
      });
      continue;
    }

    char.inBoat = false;
    const keptPreserver: ProvisionCard[] = [];
    for (const eq of char.equippedCards) {
      if (eq.kind === 'life_preserver') {
        keptPreserver.push(eq);
      } else {
        if (eq.kind === 'bucket_of_chum') {
          chumTriggers += 1;
          if (hasSharksVariant) {
            next.sharkMarkers += 1;
            events.push({ type: 'SHARK_MARKERS_UPDATED', sharkMarkers: next.sharkMarkers });
          }
        }
        next.discardPile.push(eq);
      }
    }
    char.equippedCards = keptPreserver;
    inWater.push(cid);
  }

  if (inWater.length === 0) {
    startThirstResolution(next, card, events);
    return;
  }

  next.pendingOverboard = {
    remainingCharacters: [...inWater],
    inWaterCharacters: inWater,
    responseQueue: [],
    chumTriggers,
  };
  const responders = getOverboardResponders(next, inWater);
  if (responders.length === 0) {
    resolveOverboardEffects(next, events);
    return;
  }

  next.pendingOverboard.responseQueue = responders;
  next.phase = 'OVERBOARD_RESPONSE';
  next.pendingInteraction = {
    phase: 'OVERBOARD_RESPONSE',
    expectedActors: [next.characterToPlayer[responders[0]]],
    kind: 'DIRECT_RESPONSE',
    context: { responderCharacterId: responders[0], inWaterCharacters: inWater },
  };
}

function startNavigationPhase(next: LifeboatFullState, events: LifeboatDomainEvent[]): void {
  const hasConsciousCompass = next.boatSeats.some((cid) => {
    const c = next.characters[cid];
    return isCharacterConscious(c) && c.equippedCards.some((card) => card.kind === 'compass');
  });
  if (hasConsciousCompass && next.navigationDeck.length > 0) {
    next.rowStack.push(next.navigationDeck.shift()!);
  }

  const helmsman = [...next.boatSeats]
    .reverse()
    .find((cid) => isCharacterConscious(next.characters[cid]));

  if (next.rowStack.length > 1 && helmsman) {
    next.phase = 'NAVIGATION_SELECT';
    next.pendingInteraction = {
      phase: 'NAVIGATION_SELECT',
      expectedActors: [next.characterToPlayer[helmsman]],
      kind: 'TURN_ACTION',
      context: { helmsmanCharacterId: helmsman, optionCount: next.rowStack.length },
    };
    return;
  }

  let selectedCard: NavigationCard | undefined;
  if (next.rowStack.length >= 1) {
    selectedCard = next.rowStack.shift()!;
    while (next.rowStack.length > 0) {
      next.navigationDeck.push(next.rowStack.shift()!);
    }
  } else {
    selectedCard = next.navigationDeck.shift();
  }

  if (!selectedCard) {
    finishDay(next, events);
    return;
  }

  resolveNavigationCard(next, selectedCard, events);
}

function advanceActionTurn(next: LifeboatFullState, events: LifeboatDomainEvent[]): void {
  while (next.actionQueue.length > 0) {
    const candidate = next.actionQueue[0];
    if (isCharacterConscious(next.characters[candidate])) {
      next.phase = 'ACTION_TURN';
      next.pendingInteraction = {
        phase: 'ACTION_TURN',
        expectedActors: [next.characterToPlayer[candidate]],
        kind: 'TURN_ACTION',
        context: { day: next.day, actorCharacterId: candidate },
      };
      return;
    }
    next.actionQueue.shift();
  }

  startNavigationPhase(next, events);
}

function startActionPhase(next: LifeboatFullState, events: LifeboatDomainEvent[]): void {
  next.actionQueue = next.boatSeats.filter((cid) => isCharacterConscious(next.characters[cid]));
  advanceActionTurn(next, events);
}

function startDay(next: LifeboatFullState, events: LifeboatDomainEvent[]): void {
  if (next.enabledDlcs.includes('weather_deck') && next.weatherDeck.length > 0) {
    const weather = next.weatherDeck.shift()!;
    next.currentWeather = weather;
    events.push({ type: 'WEATHER_REVEALED', day: next.day, weather });
  }

  const consciousIds = next.boatSeats.filter((cid) => isCharacterConscious(next.characters[cid]));
  const anyAlive = next.activeCharacterIds.some((cid) => isCharacterAlive(next.characters[cid]));

  if (!anyAlive) {
    finishGame(next, events);
    return;
  }

  if (consciousIds.length === 0) {
    startNavigationPhase(next, events);
    return;
  }

  if (next.provisionsDeck.length === 0) {
    startActionPhase(next, events);
    return;
  }

  const maxDraw =
    next.currentWeather?.effect === 'ICY_GALE'
      ? Math.max(1, consciousIds.length - 1)
      : consciousIds.length;
  const drawCount = Math.min(next.provisionsDeck.length, maxDraw);
  next.quartermasterPool = next.provisionsDeck.splice(0, drawCount);
  next.quartermasterQueue = [...consciousIds];
  next.phase = 'QUARTERMASTER_PICK';
  next.pendingInteraction = {
    phase: 'QUARTERMASTER_PICK',
    expectedActors: [next.characterToPlayer[consciousIds[0]]],
    kind: 'TURN_ACTION',
    context: { day: next.day, pickerCharacterId: consciousIds[0] },
  };
  events.push({ type: 'QUARTERMASTER_STARTED', day: next.day, count: drawCount });
}

function performSeatSwap(
  next: LifeboatFullState,
  charA: CharacterId,
  charB: CharacterId,
  events: LifeboatDomainEvent[],
): void {
  const idxA = next.boatSeats.indexOf(charA);
  const idxB = next.boatSeats.indexOf(charB);
  if (idxA !== -1 && idxB !== -1) {
    next.boatSeats[idxA] = charB;
    next.boatSeats[idxB] = charA;
    events.push({ type: 'SEAT_CHANGED', charA, charB });
  }
}

function performMugTransfer(
  next: LifeboatFullState,
  attackerId: CharacterId,
  targetId: CharacterId,
  source: 'EQUIPPED' | 'HAND',
  equippedCardId: string | undefined,
  rng: SeededRNG,
  events: LifeboatDomainEvent[],
): void {
  const attacker = next.characters[attackerId];
  const target = next.characters[targetId];
  let stolen: ProvisionCard | undefined;
  if (source === 'EQUIPPED' && equippedCardId) {
    const idx = target.equippedCards.findIndex((c) => c.id === equippedCardId);
    if (idx !== -1) {
      [stolen] = target.equippedCards.splice(idx, 1);
    }
  } else if (source === 'HAND' && target.hand.length > 0) {
    const pickIdx = rng.nextInt(0, target.hand.length - 1);
    [stolen] = target.hand.splice(pickIdx, 1);
  }

  if (stolen) {
    attacker.hand.push(stolen);
    events.push({
      type: 'MUG_SUCCEEDED',
      attacker: attackerId,
      target: targetId,
      cardName: source === 'EQUIPPED' ? stolen.name : null,
    });
  } else {
    events.push({
      type: 'MUG_SUCCEEDED',
      attacker: attackerId,
      target: targetId,
      cardName: null,
    });
  }
}

function executeCannibalismFeast(
  next: LifeboatFullState,
  initiatorId: CharacterId,
  corpseId: CharacterId,
  cardId: string,
  events: LifeboatDomainEvent[],
): void {
  const initiator = next.characters[initiatorId];
  const removed = removeCardFromHandOrEquipped(initiator, cardId);
  if (removed) {
    next.discardPile.push(removed.card);
  }

  const corpse = next.characters[corpseId];
  next.boatSeats = next.boatSeats.filter((cid) => cid !== corpseId);
  if (!next.lostAtSeaCharacters.includes(corpseId)) {
    next.lostAtSeaCharacters.push(corpseId);
  }
  next.discardPile.push(...corpse.hand, ...corpse.equippedCards);
  corpse.hand = [];
  corpse.equippedCards = [];
  corpse.inBoat = false;

  const healedCharacters: CharacterId[] = [];
  for (const cid of next.boatSeats) {
    const c = next.characters[cid];
    if (isCharacterConscious(c) && c.wounds > 0) {
      c.wounds = Math.max(0, c.wounds - 1);
      healedCharacters.push(cid);
      events.push({ type: 'CHARACTER_HEALED', characterId: cid, amount: 1 });
    }
  }

  events.push({
    type: 'CANNIBALISM_RESOLVED',
    initiator: initiatorId,
    corpse: corpseId,
    healedCharacters,
  });
}

function canParticipantActInCombatWeapons(
  state: Readonly<LifeboatFullState>,
  cid: CharacterId,
): boolean {
  const c = state.characters[cid];
  if (!isCharacterConscious(c)) return false;
  if (c.hand.some((card) => isWeaponCard(card))) return true;
  if (
    !c.drankThisTurn &&
    (c.hand.some((card) => card.kind === 'liquid_courage') ||
      c.equippedCards.some((card) => card.kind === 'liquid_courage'))
  ) {
    return true;
  }
  if (canMadameWongShareDrink(state, c)) return true;
  return false;
}

function beginCombatWeaponsOrResolve(
  next: LifeboatFullState,
  rng: SeededRNG,
  events: LifeboatDomainEvent[],
): void {
  const combat = next.activeCombat!;
  const participants: CharacterId[] = [
    combat.attacker,
    ...combat.attackerSupporters,
    combat.defender,
    ...combat.defenderSupporters,
  ];
  const orderedWithOptions = next.boatSeats.filter(
    (cid) => participants.includes(cid) && canParticipantActInCombatWeapons(next, cid),
  );

  if (orderedWithOptions.length > 0) {
    combat.weaponQueue = orderedWithOptions;
    next.phase = 'COMBAT_WEAPONS';
    next.pendingInteraction = {
      phase: 'COMBAT_WEAPONS',
      expectedActors: [next.characterToPlayer[orderedWithOptions[0]]],
      kind: 'DIRECT_RESPONSE',
      context: { actorCharacterId: orderedWithOptions[0] },
    };
    return;
  }

  resolveActiveCombat(next, rng, events);
}

function resolveActiveCombat(
  next: LifeboatFullState,
  rng: SeededRNG,
  events: LifeboatDomainEvent[],
): void {
  const combat = next.activeCombat!;
  const { attackerStrength, defenderStrength } = computeCombatSideStrengths(next, combat);
  const winnerSide: 'ATTACKER' | 'DEFENDER' =
    attackerStrength > defenderStrength ? 'ATTACKER' : 'DEFENDER';

  const attackerSide: CharacterId[] = [combat.attacker, ...combat.attackerSupporters];
  const defenderSide: CharacterId[] = [combat.defender, ...combat.defenderSupporters];
  const allParticipants = [...attackerSide, ...defenderSide];
  const losingSide = winnerSide === 'ATTACKER' ? defenderSide : attackerSide;
  const combatWound = next.currentWeather?.effect === 'CABIN_FEVER' ? 2 : 1;

  for (const cid of allParticipants) {
    next.characters[cid].foughtThisTurn = true;
  }

  const woundedCharacters: CharacterId[] = [];
  for (const cid of losingSide) {
    const char = next.characters[cid];
    const prevStatus = getCharacterStatus(char);
    char.wounds += combatWound;
    woundedCharacters.push(cid);
    events.push({
      type: 'CHARACTER_DAMAGED',
      characterId: cid,
      amount: combatWound,
      source: 'COMBAT',
    });
    const newStatus = getCharacterStatus(char);
    if (newStatus !== prevStatus) {
      events.push({
        type: 'CHARACTER_STATUS_CHANGED',
        characterId: cid,
        status: newStatus,
        inBoat: char.inBoat,
      });
    }
  }

  for (const entry of combat.playedWeapons) {
    if (entry.card.singleUseInCombat) {
      const char = next.characters[entry.characterId];
      const idx = char.equippedCards.findIndex((c) => c.id === entry.card.id);
      if (idx !== -1) {
        const [used] = char.equippedCards.splice(idx, 1);
        next.discardPile.push(used);
      }
    }
  }

  events.push({
    type: 'COMBAT_RESOLVED',
    winnerSide,
    attackerStrength,
    defenderStrength,
    woundedCharacters,
  });

  if (winnerSide === 'ATTACKER') {
    if (combat.reason === 'SEAT_CHANGE') {
      performSeatSwap(next, combat.attacker, combat.defender, events);
    } else if (combat.reason === 'MUG') {
      performMugTransfer(
        next,
        combat.attacker,
        combat.defender,
        combat.mugSource!,
        combat.mugEquippedCardId,
        rng,
        events,
      );
    } else if (combat.reason === 'CANNIBALISM') {
      executeCannibalismFeast(
        next,
        combat.attacker,
        combat.cannibalismCorpse!,
        combat.cannibalismCardId!,
        events,
      );
    }
  }

  next.activeCombat = null;
  next.actionQueue.shift();
  advanceActionTurn(next, events);
}

function startCombatState(
  next: LifeboatFullState,
  reason: 'SEAT_CHANGE' | 'MUG' | 'CANNIBALISM',
  attacker: CharacterId,
  defender: CharacterId,
  extra: Partial<{
    mugSource: 'EQUIPPED' | 'HAND';
    mugEquippedCardId: string;
    cannibalismCorpse: CharacterId;
    cannibalismCardId: string;
  }>,
  rng: SeededRNG,
  events: LifeboatDomainEvent[],
): void {
  const alignmentQueue = next.boatSeats.filter(
    (cid) => cid !== attacker && cid !== defender && isCharacterConscious(next.characters[cid]),
  );
  next.activeCombat = {
    reason,
    attacker,
    defender,
    ...extra,
    alignmentQueue,
    attackerSupporters: [],
    defenderSupporters: [],
    neutralCharacters: [],
    weaponQueue: [],
    playedWeapons: [],
  };
  events.push({ type: 'COMBAT_STARTED', reason, attacker, defender });

  if (alignmentQueue.length > 0) {
    next.phase = 'COMBAT_ALIGNMENT';
    next.pendingInteraction = {
      phase: 'COMBAT_ALIGNMENT',
      expectedActors: [next.characterToPlayer[alignmentQueue[0]]],
      kind: 'DIRECT_RESPONSE',
      context: { attacker, defender, reason },
    };
  } else {
    beginCombatWeaponsOrResolve(next, rng, events);
  }
}

function computeAvailableActions(
  state: Readonly<LifeboatFullState>,
  playerId: string,
): LifeboatAvailableActions | null {
  if (state.phase === 'FINISHED') return null;
  if (!state.pendingInteraction.expectedActors.includes(playerId)) return null;
  const char = getPlayerCharacter(state, playerId);
  if (!char) return null;

  const empty: LifeboatAvailableActions = {
    canPickProvisionIds: [],
    canEquipCardIds: [],
    canGiveCards: false,
    canProposeTrade: false,
    canRespondTrade: false,
    canDoNothing: false,
    canStartRow: false,
    canResolveRowChoice: false,
    changeableSeatTargets: [],
    muggableTargets: [],
    usableSpecialCards: [],
    drinkableLiquidCourageIds: [],
    canShareLiquidCourage: false,
    canRespondCannibalism: false,
    canRespondDemand: false,
    canDeclareCombatSide: false,
    playableCombatWeaponIds: [],
    canPassCombatWeapon: false,
    selectableNavigationIds: [],
    canThrowLifePreserverTargets: [],
    playableChumCardIds: [],
    canPassOverboard: false,
    usableWaterCardIds: [],
    thirstyTargets: [],
    canPassThirst: false,
  };

  switch (state.phase) {
    case 'QUARTERMASTER_PICK':
      return {
        ...empty,
        canPickProvisionIds: state.quartermasterPool.map((c) => c.id),
      };

    case 'TRADE_RESPONSE':
      return { ...empty, canRespondTrade: true };

    case 'ROW_CHOOSE':
      return { ...empty, canResolveRowChoice: true };

    case 'DEMAND_RESPONSE':
      return { ...empty, canRespondDemand: true };

    case 'CANNIBALISM_OBJECTION':
      return { ...empty, canRespondCannibalism: true };

    case 'COMBAT_ALIGNMENT':
      return { ...empty, canDeclareCombatSide: true };

    case 'COMBAT_WEAPONS': {
      const drinkIds = !char.drankThisTurn
        ? [...char.hand, ...char.equippedCards]
            .filter((c) => c.kind === 'liquid_courage')
            .map((c) => c.id)
        : [];
      return {
        ...empty,
        playableCombatWeaponIds: char.hand.filter((c) => isWeaponCard(c)).map((c) => c.id),
        drinkableLiquidCourageIds: drinkIds,
        canShareLiquidCourage: canMadameWongShareDrink(state, char),
        canPassCombatWeapon: true,
      };
    }

    case 'NAVIGATION_SELECT':
      return {
        ...empty,
        selectableNavigationIds: state.rowStack.map((c) => c.id),
      };

    case 'OVERBOARD_RESPONSE': {
      const ob = state.pendingOverboard!;
      const missingPreserver = ob.inWaterCharacters.filter(
        (cid) => !state.characters[cid].equippedCards.some((c) => c.kind === 'life_preserver'),
      );
      const hasPreserverInHand = char.hand.some((c) => c.kind === 'life_preserver');
      const chumIds = char.inBoat
        ? [...char.hand, ...char.equippedCards]
            .filter((c) => c.kind === 'bucket_of_chum')
            .map((c) => c.id)
        : [];
      return {
        ...empty,
        canThrowLifePreserverTargets: hasPreserverInHand ? missingPreserver : [],
        playableChumCardIds: chumIds,
        canPassOverboard: true,
      };
    }

    case 'THIRST_RESPONSE': {
      const thirst = state.pendingThirst!;
      const waterIds = [...char.hand, ...char.equippedCards]
        .filter((c) => c.kind === 'water')
        .map((c) => c.id);
      return {
        ...empty,
        usableWaterCardIds: waterIds,
        thirstyTargets: thirst.queue.filter((q) => q.remainingThirst > 0),
        canPassThirst: true,
      };
    }

    case 'ACTION_TURN': {
      const otherSeats = state.boatSeats.filter((cid) => cid !== char.characterId);
      const muggableTargets = otherSeats
        .map((cid) => {
          const target = state.characters[cid];
          return {
            characterId: cid,
            canStealHand: target.hand.length > 0,
            stealableEquippedIds: target.equippedCards.map((c) => c.id),
          };
        })
        .filter((t) => t.canStealHand || t.stealableEquippedIds.length > 0);

      const livingInBoat = state.boatSeats.filter((cid) => isCharacterAlive(state.characters[cid]));
      const deadInBoat = state.boatSeats.filter((cid) => !isCharacterAlive(state.characters[cid]));
      const injuredLiving = livingInBoat.filter((cid) => state.characters[cid].wounds > 0);

      const usableSpecialCards: LifeboatAvailableActions['usableSpecialCards'] = [];
      for (const card of [...char.hand, ...char.equippedCards]) {
        if (card.kind === 'medical_kit' && injuredLiving.length > 0) {
          usableSpecialCards.push({
            cardId: card.id,
            kind: 'medical_kit',
            validTargets: injuredLiving,
          });
        } else if (card.kind === 'parasol' && char.hand.some((h) => h.id === card.id)) {
          usableSpecialCards.push({
            cardId: card.id,
            kind: 'parasol',
            validTargets: [char.characterId],
          });
        } else if (card.kind === 'flare_gun' && state.navigationDeck.length > 0) {
          usableSpecialCards.push({
            cardId: card.id,
            kind: 'flare_gun',
            validTargets: [],
          });
        } else if (card.kind === 'cannibalism' && deadInBoat.length > 0) {
          usableSpecialCards.push({
            cardId: card.id,
            kind: 'cannibalism',
            validTargets: deadInBoat,
          });
        }
      }

      const otherConscious = otherSeats.filter((cid) => isCharacterConscious(state.characters[cid]));
      const isFog = state.currentWeather?.effect === 'DENSE_FOG';
      const isBecalmed = state.currentWeather?.effect === 'BECALMED';
      const drinkIds = !char.drankThisTurn
        ? [...char.hand, ...char.equippedCards]
            .filter((c) => c.kind === 'liquid_courage')
            .map((c) => c.id)
        : [];

      return {
        ...empty,
        canEquipCardIds: char.hand.filter((c) => c.canEquip).map((c) => c.id),
        canGiveCards: char.hand.length > 0 && otherConscious.length > 0,
        canProposeTrade:
          !isFog &&
          char.hand.length > 0 &&
          otherConscious.some((cid) => state.characters[cid].hand.length > 0),
        canDoNothing: true,
        canStartRow: !isBecalmed && state.navigationDeck.length > 0,
        changeableSeatTargets: otherSeats,
        muggableTargets,
        usableSpecialCards,
        drinkableLiquidCourageIds: drinkIds,
        canShareLiquidCourage: canMadameWongShareDrink(state, char),
      };
    }
  }
}

function projectView(state: Readonly<LifeboatFullState>, viewerId: string | null): LifeboatPlayerView {
  const viewerCharId = viewerId ? state.playerToCharacter[viewerId] ?? null : null;
  const isFinished = state.phase === 'FINISHED';

  const activePicker = state.quartermasterQueue[0] ?? null;
  const canSeeQuartermaster =
    state.phase === 'QUARTERMASTER_PICK' && viewerCharId !== null && viewerCharId === activePicker;

  const canSeePendingRow =
    state.phase === 'ROW_CHOOSE' &&
    viewerCharId !== null &&
    state.pendingRow?.rower === viewerCharId;

  const helmsman = [...state.boatSeats]
    .reverse()
    .find((cid) => isCharacterConscious(state.characters[cid]));
  const canSeeHelmsmanStack =
    state.phase === 'NAVIGATION_SELECT' && viewerCharId !== null && viewerCharId === helmsman;

  const activeCombatView = state.activeCombat
    ? (() => {
        const strengths = computeCombatSideStrengths(state, state.activeCombat);
        return {
          reason: state.activeCombat.reason,
          attackerId: state.activeCombat.attacker,
          defenderId: state.activeCombat.defender,
          attackerSupporters: [...state.activeCombat.attackerSupporters],
          defenderSupporters: [...state.activeCombat.defenderSupporters],
          neutralCharacters: [...state.activeCombat.neutralCharacters],
          attackerTotalStrength: strengths.attackerStrength,
          defenderTotalStrength: strengths.defenderStrength,
          playedWeapons: state.activeCombat.playedWeapons.map((w) => ({
            characterId: w.characterId,
            card: { ...w.card },
          })),
        };
      })()
    : null;

  return {
    gameId: 'lifeboat',
    seq: state.seq,
    enabledDlcs: [...state.enabledDlcs],
    day: state.day,
    phase: state.phase,
    birds: state.birds,
    sharkMarkers: state.sharkMarkers,
    currentWeather: state.currentWeather ? { ...state.currentWeather } : null,
    myCharacterId: viewerCharId,
    provisionsRemainingCount: state.provisionsDeck.length,
    navigationRemainingCount: state.navigationDeck.length,
    rowStackCount: state.rowStack.length,
    discardCount: state.discardPile.length,
    boatSeats: [...state.boatSeats],
    lostAtSeaCharacters: [...state.lostAtSeaCharacters],
    characters: state.activeCharacterIds.map((cid) => {
      const char = state.characters[cid];
      const def = LIFEBOAT_CHARACTER_BY_ID[cid];
      const isSelf = viewerCharId !== null && viewerCharId === cid;
      const revealPrivate = isSelf || isFinished;
      const seatIndex = state.boatSeats.indexOf(cid);

      return {
        characterId: cid,
        playerId: char.playerId,
        playerName: char.playerName,
        name: def.name,
        size: def.size,
        survivalPoints: def.survivalPoints,
        ability: def.ability,
        seatIndex,
        inBoat: char.inBoat,
        wounds: char.wounds,
        status: getCharacterStatus(char),
        rowedThisTurn: char.rowedThisTurn,
        foughtThisTurn: char.foughtThisTurn,
        drankThisTurn: char.drankThisTurn,
        equippedCards: char.equippedCards.map((c) => ({ ...c })),
        handCount: char.hand.length,
        hand: revealPrivate ? char.hand.map((c) => ({ ...c })) : null,
        loveTarget: revealPrivate ? char.loveTarget : null,
        hateTarget: revealPrivate ? char.hateTarget : null,
      };
    }),
    pendingInteraction: state.pendingInteraction,
    quartermasterPool: canSeeQuartermaster
      ? state.quartermasterPool.map((c) => ({ ...c }))
      : null,
    pendingRowCards: canSeePendingRow
      ? state.pendingRow!.drawnCards.map((c) => ({ ...c }))
      : null,
    helmsmanRowStack: canSeeHelmsmanStack ? state.rowStack.map((c) => ({ ...c })) : null,
    activeCombat: activeCombatView,
    activeNavigationCard: state.activeNavigationCard ? { ...state.activeNavigationCard } : null,
    pendingOverboardCharacters: state.pendingOverboard
      ? [...state.pendingOverboard.inWaterCharacters]
      : [],
    pendingThirstQueue: state.pendingThirst
      ? state.pendingThirst.queue.map((q) => ({ ...q }))
      : [],
    winnerIds: [...state.winnerIds],
    availableActions: viewerId ? computeAvailableActions(state, viewerId) : null,
  };
}

function getBoundsForDlcs(enabledDlcs: readonly string[]): {
  minPlayers: number;
  maxPlayers: number;
} {
  let maxPlayers = 6;
  if (enabledDlcs.includes('cannibalism')) maxPlayers += 1;
  if (enabledDlcs.includes('liquid_courage')) maxPlayers += 1;
  return { minPlayers: 4, maxPlayers };
}

export const lifeboatModule: IGameModule<
  LifeboatFullState,
  LifeboatCommand,
  LifeboatPlayerView,
  LifeboatDomainEvent
> = {
  metadata: {
    gameId: 'lifeboat',
    name: '怒海求生（救生艇）',
    minPlayers: 4,
    maxPlayers: 6,
    estimatedMinutes: 45,
    description:
      '经典聚会心理博弈桌游：救生艇座次争夺、轮传物资分配、站队群架、口渴求生与隐藏爱恨身份计分（支持食人、借酒壮胆、天气甲板与狂鲨变体）。',
    availableDlcs: [...LIFEBOAT_DLCS],
  },
  commandSchema: LifeboatCommandSchema,

  resolvePlayerBounds(enabledDlcs: readonly string[]) {
    return getBoundsForDlcs(enabledDlcs);
  },

  validateDlcSelection(enabledDlcs: readonly string[]): ValidationResult {
    const allowed = new Set<string>(LIFEBOAT_DLC_IDS);
    for (const id of enabledDlcs) {
      if (!allowed.has(id)) {
        return fail(ErrorCode.INVALID_DLC_CONFIG, `怒海求生不支持扩展模块: ${id}`);
      }
    }
    return { valid: true };
  },

  setupGame(
    players: GamePlayerSetup[],
    options: Record<string, unknown>,
    rng: SeededRNG,
  ): LifeboatFullState {
    const rawDlcs = Array.isArray(options?.enabledDlcs) ? (options.enabledDlcs as string[]) : [];
    const enabledDlcs = Array.from(new Set(rawDlcs)).filter((id): id is LifeboatDlcId =>
      (LIFEBOAT_DLC_IDS as readonly string[]).includes(id),
    );
    const bounds = getBoundsForDlcs(enabledDlcs);
    if (players.length < bounds.minPlayers || players.length > bounds.maxPlayers) {
      throw new Error(
        `怒海求生当前扩展配置支持 ${bounds.minPlayers} 至 ${bounds.maxPlayers} 人游玩，当前人数: ${players.length}`,
      );
    }

    const sortedPlayers = [...players].sort((a, b) => a.seatIndex - b.seatIndex);
    const dlcChars = LIFEBOAT_DLC_CHARACTERS.filter((c) => enabledDlcs.includes(c.dlcId));
    const baseNeedCount = Math.max(0, sortedPlayers.length - dlcChars.length);
    const chosenBaseChars = rng.shuffle(LIFEBOAT_CHARACTERS).slice(0, baseNeedCount);
    const chosenCharDefs = [...dlcChars, ...chosenBaseChars].sort((a, b) => {
      if (a.seatOrder !== b.seatOrder) return a.seatOrder - b.seatOrder;
      return a.id.localeCompare(b.id);
    });

    const activeCharacterIds = chosenCharDefs.map((c) => c.id);
    const shuffledCharsForPlayers = rng.shuffle(chosenCharDefs);
    const loveDeck = rng.shuffle(activeCharacterIds);
    const hateDeck = rng.shuffle(activeCharacterIds);

    const provisionsPool = [...LIFEBOAT_PROVISIONS];
    const navigationPool = [...LIFEBOAT_NAVIGATION_CARDS];
    if (enabledDlcs.includes('cannibalism')) {
      provisionsPool.push(...LIFEBOAT_CANNIBALISM_PROVISIONS);
      navigationPool.push(...LIFEBOAT_CANNIBALISM_NAVIGATION);
    }
    if (enabledDlcs.includes('liquid_courage')) {
      provisionsPool.push(...LIFEBOAT_LIQUID_COURAGE_PROVISIONS);
      navigationPool.push(...LIFEBOAT_LIQUID_COURAGE_NAVIGATION);
    }

    const provisionsDeck = rng.shuffle(provisionsPool);
    const navigationDeck = rng.shuffle(navigationPool);
    const weatherDeck = enabledDlcs.includes('weather_deck')
      ? rng.shuffle(LIFEBOAT_WEATHER_CARDS)
      : [];

    const characters = {} as Record<CharacterId, LifeboatCharacterState>;
    const playerToCharacter: Record<string, CharacterId> = {};
    const characterToPlayer = {} as Record<CharacterId, string>;

    for (let i = 0; i < sortedPlayers.length; i += 1) {
      const player = sortedPlayers[i];
      const charDef = shuffledCharsForPlayers[i];
      const initialCard = provisionsDeck.shift()!;

      playerToCharacter[player.id] = charDef.id;
      characterToPlayer[charDef.id] = player.id;
      characters[charDef.id] = {
        characterId: charDef.id,
        playerId: player.id,
        playerName: player.name,
        inBoat: true,
        wounds: 0,
        rowedThisTurn: false,
        foughtThisTurn: false,
        drankThisTurn: false,
        hand: [initialCard],
        equippedCards: [],
        loveTarget: loveDeck[i],
        hateTarget: hateDeck[i],
      };
    }

    const state: LifeboatFullState = {
      gameId: 'lifeboat',
      seq: 0,
      rngSeed: rng.getSeed(),
      rngCursor: rng.getCursor(),
      enabledDlcs,
      day: 1,
      phase: 'QUARTERMASTER_PICK',
      birds: 0,
      sharkMarkers: 0,
      weatherDeck,
      currentWeather: null,
      activeCharacterIds,
      boatSeats: [...activeCharacterIds],
      lostAtSeaCharacters: [],
      characters,
      playerToCharacter,
      characterToPlayer,
      provisionsDeck,
      navigationDeck,
      rowStack: [],
      discardPile: [],
      quartermasterQueue: [],
      quartermasterPool: [],
      actionQueue: [],
      pendingTrade: null,
      pendingRow: null,
      pendingDemand: null,
      pendingCannibalism: null,
      activeCombat: null,
      activeNavigationCard: null,
      pendingOverboard: null,
      pendingThirst: null,
      winnerIds: [],
      pendingInteraction: {
        phase: 'QUARTERMASTER_PICK',
        expectedActors: [],
        kind: 'TURN_ACTION',
        context: {},
      },
    };

    const dummyEvents: LifeboatDomainEvent[] = [];
    startDay(state, dummyEvents);
    state.rngCursor = rng.getCursor();
    return state;
  },

  validateCommand(
    state: Readonly<LifeboatFullState>,
    actorId: string,
    command: LifeboatCommand,
  ): ValidationResult {
    if (state.phase === 'FINISHED') {
      return fail(ErrorCode.RULE_VIOLATION, '对局已结束');
    }
    if (!state.pendingInteraction.expectedActors.includes(actorId)) {
      return fail(ErrorCode.NOT_YOUR_TURN, '当前不是你的响应或行动阶段');
    }
    const actorChar = getPlayerCharacter(state, actorId);
    if (!actorChar) {
      return fail(ErrorCode.NOT_IN_ROOM, '玩家不存在于当前对局中');
    }

    switch (state.phase) {
      case 'QUARTERMASTER_PICK': {
        if (command.type !== 'PICK_PROVISION') {
          return fail(ErrorCode.RULE_VIOLATION, '补给阶段只能从轮传牌堆中挑选 1 张物资卡');
        }
        if (!state.quartermasterPool.some((c) => c.id === command.cardId)) {
          return fail(ErrorCode.RULE_VIOLATION, '所选物资卡不在当前补给池中');
        }
        return { valid: true };
      }

      case 'TRADE_RESPONSE': {
        if (command.type !== 'RESPOND_TRADE') {
          return fail(ErrorCode.RULE_VIOLATION, '必须先响应当前的交易提议');
        }
        return { valid: true };
      }

      case 'ROW_CHOOSE': {
        if (command.type !== 'RESOLVE_ROW_CHOICE') {
          return fail(ErrorCode.RULE_VIOLATION, '必须先完成划船航行卡的筛选');
        }
        const drawnIds = new Set(state.pendingRow!.drawnCards.map((c) => c.id));
        const keepIds = new Set(command.keepInRowStackIds);
        if (keepIds.size !== command.keepInRowStackIds.length) {
          return fail(ErrorCode.RULE_VIOLATION, '保留航行卡列表存在重复 ID');
        }
        for (const id of keepIds) {
          if (!drawnIds.has(id)) {
            return fail(ErrorCode.RULE_VIOLATION, '只能选择本次划船抽到的航行卡');
          }
        }
        return { valid: true };
      }

      case 'DEMAND_RESPONSE': {
        if (command.type !== 'RESPOND_DEMAND') {
          return fail(ErrorCode.RULE_VIOLATION, '当前必须选择同意对方要求或开战反抗');
        }
        return { valid: true };
      }

      case 'CANNIBALISM_OBJECTION': {
        if (command.type !== 'RESPOND_CANNIBALISM') {
          return fail(ErrorCode.RULE_VIOLATION, '当前必须表态是否允许或武力阻止食人行动');
        }
        return { valid: true };
      }

      case 'COMBAT_ALIGNMENT': {
        if (command.type !== 'DECLARE_COMBAT_SIDE') {
          return fail(ErrorCode.RULE_VIOLATION, '当前必须表态战斗站队方向');
        }
        return { valid: true };
      }

      case 'COMBAT_WEAPONS': {
        if (command.type === 'DRINK_LIQUID_COURAGE') {
          if (actorChar.drankThisTurn) {
            return fail(ErrorCode.RULE_VIOLATION, '每名角色每回合最多只能喝一口借酒壮胆');
          }
          const card = hasCardInHandOrEquipped(actorChar, command.cardId);
          if (!card || card.kind !== 'liquid_courage') {
            return fail(ErrorCode.RULE_VIOLATION, '你没有可用的借酒壮胆卡牌');
          }
          return { valid: true };
        }
        if (command.type === 'SHARE_LIQUID_COURAGE') {
          if (!canMadameWongShareDrink(state, actorChar)) {
            return fail(ErrorCode.RULE_VIOLATION, '当前不满足黄夫人蹭酒条件');
          }
          return { valid: true };
        }
        if (command.type !== 'PLAY_COMBAT_WEAPON') {
          return fail(ErrorCode.RULE_VIOLATION, '当前为战斗出牌阶段，请亮出武器、喝酒或跳过');
        }
        if (command.cardId !== null) {
          const card = actorChar.hand.find((c) => c.id === command.cardId);
          if (!card || !isWeaponCard(card)) {
            return fail(ErrorCode.RULE_VIOLATION, '只能从手牌中打出有效的武器卡');
          }
        }
        return { valid: true };
      }

      case 'NAVIGATION_SELECT': {
        if (command.type !== 'SELECT_NAVIGATION_CARD') {
          return fail(ErrorCode.RULE_VIOLATION, '舵手必须从划船堆中选择 1 张航行卡结算');
        }
        if (!state.rowStack.some((c) => c.id === command.cardId)) {
          return fail(ErrorCode.RULE_VIOLATION, '所选航行卡不在划船堆中');
        }
        return { valid: true };
      }

      case 'OVERBOARD_RESPONSE': {
        if (command.type !== 'RESPOND_OVERBOARD') {
          return fail(ErrorCode.RULE_VIOLATION, '当前为落水应急响应阶段');
        }
        const ob = state.pendingOverboard!;
        if (command.action === 'PASS') return { valid: true };
        if (command.action === 'THROW_LIFE_PRESERVER') {
          if (!command.cardId || !command.targetCharacterId) {
            return fail(ErrorCode.RULE_VIOLATION, '投掷救生圈必须指定卡牌与落水目标');
          }
          const card = actorChar.hand.find((c) => c.id === command.cardId);
          if (!card || card.kind !== 'life_preserver') {
            return fail(ErrorCode.RULE_VIOLATION, '手牌中没有可用的救生圈');
          }
          if (!ob.inWaterCharacters.includes(command.targetCharacterId)) {
            return fail(ErrorCode.RULE_VIOLATION, '目标不在当前落水名单中');
          }
          if (
            state.characters[command.targetCharacterId].equippedCards.some(
              (c) => c.kind === 'life_preserver',
            )
          ) {
            return fail(ErrorCode.RULE_VIOLATION, '目标身上已配备救生圈');
          }
          return { valid: true };
        }
        if (command.action === 'PLAY_CHUM') {
          if (!actorChar.inBoat) {
            return fail(ErrorCode.RULE_VIOLATION, '落水者自身不能主动打出鲨鱼饵');
          }
          if (!command.cardId) {
            return fail(ErrorCode.RULE_VIOLATION, '必须指定鲨鱼饵卡牌 ID');
          }
          const card = hasCardInHandOrEquipped(actorChar, command.cardId);
          if (!card || card.kind !== 'bucket_of_chum') {
            return fail(ErrorCode.RULE_VIOLATION, '你没有可用的鲨鱼饵');
          }
          return { valid: true };
        }
        return fail(ErrorCode.RULE_VIOLATION, '未知落水响应类型');
      }

      case 'THIRST_RESPONSE': {
        if (command.type !== 'RESPOND_THIRST') {
          return fail(ErrorCode.RULE_VIOLATION, '当前为口渴喝水响应阶段');
        }
        if (command.action === 'PASS') return { valid: true };
        if (!command.cardId || !command.targetCharacterId) {
          return fail(ErrorCode.RULE_VIOLATION, '喝水必须指定水卡与救援目标');
        }
        const water = hasCardInHandOrEquipped(actorChar, command.cardId);
        if (!water || water.kind !== 'water') {
          return fail(ErrorCode.RULE_VIOLATION, '你没有可用的淡水卡');
        }
        const entry = state.pendingThirst!.queue.find(
          (q) => q.characterId === command.targetCharacterId && q.remainingThirst > 0,
        );
        if (!entry) {
          return fail(ErrorCode.RULE_VIOLATION, '该角色当前不需要喝水');
        }
        return { valid: true };
      }

      case 'ACTION_TURN': {
        if (!isCharacterConscious(actorChar)) {
          return fail(ErrorCode.RULE_VIOLATION, '昏迷或死亡角色无法行动');
        }
        switch (command.type) {
          case 'DO_NOTHING':
            return { valid: true };

          case 'EQUIP_CARD': {
            const card = actorChar.hand.find((c) => c.id === command.cardId);
            if (!card) {
              return fail(ErrorCode.RULE_VIOLATION, '手牌中找不到该物资卡');
            }
            if (!card.canEquip) {
              return fail(ErrorCode.RULE_VIOLATION, '该卡牌需通过特殊行动触发，不能直接展示');
            }
            return { valid: true };
          }

          case 'GIVE_CARD': {
            if (command.targetCharacterId === actorChar.characterId) {
              return fail(ErrorCode.RULE_VIOLATION, '不能把牌赠予自己');
            }
            const target = state.characters[command.targetCharacterId];
            if (!target || !isCharacterConscious(target)) {
              return fail(ErrorCode.RULE_VIOLATION, '只能向船上清醒的角色赠牌');
            }
            if (!actorChar.hand.some((c) => c.id === command.cardId)) {
              return fail(ErrorCode.RULE_VIOLATION, '只能从手牌中赠出卡牌');
            }
            return { valid: true };
          }

          case 'PROPOSE_TRADE': {
            if (state.currentWeather?.effect === 'DENSE_FOG') {
              return fail(ErrorCode.RULE_VIOLATION, '浓雾天气生效中，今日禁止玩家之间交易');
            }
            if (command.targetCharacterId === actorChar.characterId) {
              return fail(ErrorCode.RULE_VIOLATION, '不能向自己发起交易');
            }
            const target = state.characters[command.targetCharacterId];
            if (!target || !isCharacterConscious(target)) {
              return fail(ErrorCode.RULE_VIOLATION, '交易对象必须是船上清醒角色');
            }
            for (const id of command.offeredCardIds) {
              if (!actorChar.hand.some((c) => c.id === id)) {
                return fail(ErrorCode.RULE_VIOLATION, '你并不持有要交换出的手牌');
              }
            }
            for (const id of command.requestedCardIds) {
              if (!target.hand.some((c) => c.id === id)) {
                return fail(ErrorCode.RULE_VIOLATION, '对方手牌中没有你请求的卡牌');
              }
            }
            return { valid: true };
          }

          case 'DRINK_LIQUID_COURAGE': {
            if (actorChar.drankThisTurn) {
              return fail(ErrorCode.RULE_VIOLATION, '每名角色每回合最多只能喝一口借酒壮胆');
            }
            const card = hasCardInHandOrEquipped(actorChar, command.cardId);
            if (!card || card.kind !== 'liquid_courage') {
              return fail(ErrorCode.RULE_VIOLATION, '你没有可用的借酒壮胆卡牌');
            }
            return { valid: true };
          }

          case 'SHARE_LIQUID_COURAGE': {
            if (!canMadameWongShareDrink(state, actorChar)) {
              return fail(ErrorCode.RULE_VIOLATION, '当前不满足黄夫人蹭酒条件');
            }
            return { valid: true };
          }

          case 'START_ROW': {
            if (state.currentWeather?.effect === 'BECALMED') {
              return fail(ErrorCode.RULE_VIOLATION, '赤道无风天气生效中，今日禁止划船');
            }
            if (state.navigationDeck.length === 0) {
              return fail(ErrorCode.RULE_VIOLATION, '航行牌堆已空，无法继续划船');
            }
            return { valid: true };
          }

          case 'REQUEST_SEAT_CHANGE': {
            if (command.targetCharacterId === actorChar.characterId) {
              return fail(ErrorCode.RULE_VIOLATION, '不能与自己更换座位');
            }
            const target = state.characters[command.targetCharacterId];
            if (!target || !target.inBoat) {
              return fail(ErrorCode.RULE_VIOLATION, '目标角色不在船上');
            }
            return { valid: true };
          }

          case 'REQUEST_MUG': {
            if (command.targetCharacterId === actorChar.characterId) {
              return fail(ErrorCode.RULE_VIOLATION, '不能抢劫自己');
            }
            const target = state.characters[command.targetCharacterId];
            if (!target || !target.inBoat) {
              return fail(ErrorCode.RULE_VIOLATION, '目标角色不在船上');
            }
            if (command.targetSource === 'HAND') {
              if (target.hand.length === 0) {
                return fail(ErrorCode.RULE_VIOLATION, '目标手牌为空，无可抢夺的手牌');
              }
            } else {
              if (
                !command.equippedCardId ||
                !target.equippedCards.some((c) => c.id === command.equippedCardId)
              ) {
                return fail(ErrorCode.RULE_VIOLATION, '目标面前不存在该公开物资卡');
              }
            }
            return { valid: true };
          }

          case 'USE_SPECIAL_CARD': {
            const card = hasCardInHandOrEquipped(actorChar, command.cardId);
            if (!card) {
              return fail(ErrorCode.RULE_VIOLATION, '你未持有该特殊行动卡');
            }
            if (card.kind === 'medical_kit') {
              if (!command.targetCharacterId) {
                return fail(ErrorCode.RULE_VIOLATION, '使用医疗包必须指定治疗目标');
              }
              const target = state.characters[command.targetCharacterId];
              if (!target || !target.inBoat || !isCharacterAlive(target) || target.wounds <= 0) {
                return fail(ErrorCode.RULE_VIOLATION, '医疗包只能用于治疗船上受伤且存活的角色');
              }
              return { valid: true };
            }
            if (card.kind === 'parasol') {
              if (!actorChar.hand.some((c) => c.id === command.cardId)) {
                return fail(ErrorCode.RULE_VIOLATION, '遮阳伞必须从手牌中消耗行动打开');
              }
              return { valid: true };
            }
            if (card.kind === 'flare_gun') {
              if (state.navigationDeck.length === 0) {
                return fail(ErrorCode.RULE_VIOLATION, '航行牌堆为空，无法发射信号枪');
              }
              return { valid: true };
            }
            if (card.kind === 'cannibalism') {
              if (!command.targetCharacterId) {
                return fail(ErrorCode.RULE_VIOLATION, '使用人吃人必须指定船上一具尸体');
              }
              const target = state.characters[command.targetCharacterId];
              if (!target || !target.inBoat || isCharacterAlive(target)) {
                return fail(ErrorCode.RULE_VIOLATION, '人吃人只能针对船上的死亡角色尸体使用');
              }
              return { valid: true };
            }
            return fail(ErrorCode.RULE_VIOLATION, '该卡牌不属于可触发特殊行动的物资卡');
          }

          default:
            return fail(ErrorCode.RULE_VIOLATION, '当前为常规行动阶段，指令不合法');
        }
      }
    }
  },

  applyCommand(
    state: Readonly<LifeboatFullState>,
    actorId: string,
    command: LifeboatCommand,
    rng: SeededRNG,
  ): ApplyResult<LifeboatFullState, LifeboatDomainEvent> {
    const next = structuredClone(state) as LifeboatFullState;
    next.seq += 1;
    const events: LifeboatDomainEvent[] = [];
    const actorChar = next.characters[next.playerToCharacter[actorId]];

    switch (command.type) {
      case 'PICK_PROVISION': {
        const idx = next.quartermasterPool.findIndex((c) => c.id === command.cardId);
        const [picked] = next.quartermasterPool.splice(idx, 1);
        actorChar.hand.push(picked);
        next.quartermasterQueue.shift();
        events.push({ type: 'PROVISION_PICKED', characterId: actorChar.characterId });

        if (next.quartermasterPool.length > 0 && next.quartermasterQueue.length > 0) {
          const nextPicker = next.quartermasterQueue[0];
          next.pendingInteraction = {
            phase: 'QUARTERMASTER_PICK',
            expectedActors: [next.characterToPlayer[nextPicker]],
            kind: 'TURN_ACTION',
            context: { day: next.day, pickerCharacterId: nextPicker },
          };
        } else {
          next.quartermasterQueue = [];
          next.quartermasterPool = [];
          startActionPhase(next, events);
        }
        break;
      }

      case 'EQUIP_CARD': {
        const idx = actorChar.hand.findIndex((c) => c.id === command.cardId);
        const [card] = actorChar.hand.splice(idx, 1);
        actorChar.equippedCards.push(card);
        events.push({
          type: 'CARD_EQUIPPED',
          characterId: actorChar.characterId,
          cardId: card.id,
          cardName: card.name,
        });
        break;
      }

      case 'GIVE_CARD': {
        const idx = actorChar.hand.findIndex((c) => c.id === command.cardId);
        const [card] = actorChar.hand.splice(idx, 1);
        next.characters[command.targetCharacterId].hand.push(card);
        events.push({
          type: 'CARD_GIVEN',
          from: actorChar.characterId,
          to: command.targetCharacterId,
        });
        break;
      }

      case 'PROPOSE_TRADE': {
        next.pendingTrade = {
          proposer: actorChar.characterId,
          target: command.targetCharacterId,
          offeredCardIds: [...command.offeredCardIds],
          requestedCardIds: [...command.requestedCardIds],
        };
        next.phase = 'TRADE_RESPONSE';
        next.pendingInteraction = {
          phase: 'TRADE_RESPONSE',
          expectedActors: [next.characterToPlayer[command.targetCharacterId]],
          kind: 'DIRECT_RESPONSE',
          context: {
            proposer: actorChar.characterId,
            offeredCardIds: command.offeredCardIds,
            requestedCardIds: command.requestedCardIds,
          },
        };
        break;
      }

      case 'RESPOND_TRADE': {
        const trade = next.pendingTrade!;
        next.pendingTrade = null;
        if (command.accept) {
          const proposer = next.characters[trade.proposer];
          const target = next.characters[trade.target];
          const offered: ProvisionCard[] = [];
          for (const id of trade.offeredCardIds) {
            const idx = proposer.hand.findIndex((c) => c.id === id);
            if (idx !== -1) offered.push(proposer.hand.splice(idx, 1)[0]);
          }
          const requested: ProvisionCard[] = [];
          for (const id of trade.requestedCardIds) {
            const idx = target.hand.findIndex((c) => c.id === id);
            if (idx !== -1) requested.push(target.hand.splice(idx, 1)[0]);
          }
          proposer.hand.push(...requested);
          target.hand.push(...offered);
          events.push({
            type: 'TRADE_COMPLETED',
            from: trade.proposer,
            to: trade.target,
          });
        }
        next.phase = 'ACTION_TURN';
        next.pendingInteraction = {
          phase: 'ACTION_TURN',
          expectedActors: [next.characterToPlayer[trade.proposer]],
          kind: 'TURN_ACTION',
          context: { day: next.day, actorCharacterId: trade.proposer },
        };
        break;
      }

      case 'DRINK_LIQUID_COURAGE': {
        const hIdx = actorChar.hand.findIndex((c) => c.id === command.cardId);
        if (hIdx !== -1) {
          const [bottle] = actorChar.hand.splice(hIdx, 1);
          actorChar.equippedCards.push(bottle);
        }
        actorChar.drankThisTurn = true;
        events.push({
          type: 'LIQUID_COURAGE_DRUNK',
          characterId: actorChar.characterId,
          shared: false,
        });
        if (next.phase === 'COMBAT_WEAPONS') {
          const combat = next.activeCombat!;
          if (!canParticipantActInCombatWeapons(next, actorChar.characterId)) {
            combat.weaponQueue.shift();
          }
          if (combat.weaponQueue.length > 0) {
            const nextCid = combat.weaponQueue[0];
            next.pendingInteraction = {
              phase: 'COMBAT_WEAPONS',
              expectedActors: [next.characterToPlayer[nextCid]],
              kind: 'DIRECT_RESPONSE',
              context: { actorCharacterId: nextCid },
            };
          } else {
            resolveActiveCombat(next, rng, events);
          }
        }
        break;
      }

      case 'SHARE_LIQUID_COURAGE': {
        actorChar.drankThisTurn = true;
        events.push({
          type: 'LIQUID_COURAGE_DRUNK',
          characterId: actorChar.characterId,
          shared: true,
        });
        if (next.phase === 'COMBAT_WEAPONS') {
          const combat = next.activeCombat!;
          if (!canParticipantActInCombatWeapons(next, actorChar.characterId)) {
            combat.weaponQueue.shift();
          }
          if (combat.weaponQueue.length > 0) {
            const nextCid = combat.weaponQueue[0];
            next.pendingInteraction = {
              phase: 'COMBAT_WEAPONS',
              expectedActors: [next.characterToPlayer[nextCid]],
              kind: 'DIRECT_RESPONSE',
              context: { actorCharacterId: nextCid },
            };
          } else {
            resolveActiveCombat(next, rng, events);
          }
        }
        break;
      }

      case 'DO_NOTHING': {
        next.actionQueue.shift();
        advanceActionTurn(next, events);
        break;
      }

      case 'START_ROW': {
        const oarBonus = actorChar.equippedCards.filter((c) => c.kind === 'oar').length;
        const tailwindBonus = next.currentWeather?.effect === 'TAILWIND' ? 1 : 0;
        const drawCount = Math.min(2 + oarBonus + tailwindBonus, next.navigationDeck.length);
        const drawnCards = next.navigationDeck.splice(0, drawCount);
        actorChar.rowedThisTurn = true;
        next.pendingRow = {
          rower: actorChar.characterId,
          drawnCards,
        };
        next.phase = 'ROW_CHOOSE';
        next.pendingInteraction = {
          phase: 'ROW_CHOOSE',
          expectedActors: [actorId],
          kind: 'FORCED_CHOICE',
          context: { rower: actorChar.characterId, count: drawnCards.length },
        };
        break;
      }

      case 'RESOLVE_ROW_CHOICE': {
        const pendingRow = next.pendingRow!;
        next.pendingRow = null;
        const keepSet = new Set(command.keepInRowStackIds);
        for (const card of pendingRow.drawnCards) {
          if (keepSet.has(card.id)) {
            next.rowStack.push(card);
          } else {
            next.navigationDeck.push(card);
          }
        }
        events.push({
          type: 'ROWED',
          characterId: pendingRow.rower,
          keptCount: keepSet.size,
        });
        next.actionQueue.shift();
        advanceActionTurn(next, events);
        break;
      }

      case 'REQUEST_SEAT_CHANGE': {
        const target = next.characters[command.targetCharacterId];
        if (getCharacterStatus(target) !== 'CONSCIOUS') {
          performSeatSwap(next, actorChar.characterId, target.characterId, events);
          next.actionQueue.shift();
          advanceActionTurn(next, events);
        } else {
          next.pendingDemand = {
            reason: 'SEAT_CHANGE',
            attacker: actorChar.characterId,
            target: target.characterId,
          };
          next.phase = 'DEMAND_RESPONSE';
          next.pendingInteraction = {
            phase: 'DEMAND_RESPONSE',
            expectedActors: [next.characterToPlayer[target.characterId]],
            kind: 'DIRECT_RESPONSE',
            context: {
              reason: 'SEAT_CHANGE',
              attacker: actorChar.characterId,
              target: target.characterId,
            },
          };
        }
        break;
      }

      case 'REQUEST_MUG': {
        const target = next.characters[command.targetCharacterId];
        const isFogHandSteal =
          next.currentWeather?.effect === 'DENSE_FOG' && command.targetSource === 'HAND';
        const isKidPickpocket = actorChar.characterId === 'kid' && command.targetSource === 'HAND';
        if (getCharacterStatus(target) !== 'CONSCIOUS' || isKidPickpocket || isFogHandSteal) {
          performMugTransfer(
            next,
            actorChar.characterId,
            target.characterId,
            command.targetSource,
            command.equippedCardId,
            rng,
            events,
          );
          next.actionQueue.shift();
          advanceActionTurn(next, events);
        } else {
          next.pendingDemand = {
            reason: 'MUG',
            attacker: actorChar.characterId,
            target: target.characterId,
            mugSource: command.targetSource,
            mugEquippedCardId: command.equippedCardId,
          };
          next.phase = 'DEMAND_RESPONSE';
          next.pendingInteraction = {
            phase: 'DEMAND_RESPONSE',
            expectedActors: [next.characterToPlayer[target.characterId]],
            kind: 'DIRECT_RESPONSE',
            context: {
              reason: 'MUG',
              attacker: actorChar.characterId,
              target: target.characterId,
              targetSource: command.targetSource,
              equippedCardId: command.equippedCardId ?? null,
            },
          };
        }
        break;
      }

      case 'RESPOND_DEMAND': {
        const demand = next.pendingDemand!;
        next.pendingDemand = null;
        if (command.decision === 'ACCEPT') {
          if (demand.reason === 'SEAT_CHANGE') {
            performSeatSwap(next, demand.attacker, demand.target, events);
          } else {
            performMugTransfer(
              next,
              demand.attacker,
              demand.target,
              demand.mugSource!,
              demand.mugEquippedCardId,
              rng,
              events,
            );
          }
          next.actionQueue.shift();
          advanceActionTurn(next, events);
        } else {
          startCombatState(
            next,
            demand.reason,
            demand.attacker,
            demand.target,
            {
              mugSource: demand.mugSource,
              mugEquippedCardId: demand.mugEquippedCardId,
            },
            rng,
            events,
          );
        }
        break;
      }

      case 'RESPOND_CANNIBALISM': {
        const can = next.pendingCannibalism!;
        const objectorCid = can.objectionQueue.shift()!;
        if (command.decision === 'FIGHT') {
          next.pendingCannibalism = null;
          startCombatState(
            next,
            'CANNIBALISM',
            can.initiator,
            objectorCid,
            {
              cannibalismCorpse: can.corpse,
              cannibalismCardId: can.cardId,
            },
            rng,
            events,
          );
        } else if (can.objectionQueue.length > 0) {
          const nextObj = can.objectionQueue[0];
          next.pendingInteraction = {
            phase: 'CANNIBALISM_OBJECTION',
            expectedActors: [next.characterToPlayer[nextObj]],
            kind: 'DIRECT_RESPONSE',
            context: { initiator: can.initiator, corpse: can.corpse },
          };
        } else {
          next.pendingCannibalism = null;
          executeCannibalismFeast(next, can.initiator, can.corpse, can.cardId, events);
          next.actionQueue.shift();
          advanceActionTurn(next, events);
        }
        break;
      }

      case 'DECLARE_COMBAT_SIDE': {
        const combat = next.activeCombat!;
        const currentCid = combat.alignmentQueue.shift()!;
        if (command.side === 'ATTACKER') {
          combat.attackerSupporters.push(currentCid);
        } else if (command.side === 'DEFENDER') {
          combat.defenderSupporters.push(currentCid);
        } else {
          combat.neutralCharacters.push(currentCid);
        }
        events.push({
          type: 'COMBAT_SIDE_DECLARED',
          characterId: currentCid,
          side: command.side,
        });

        if (combat.alignmentQueue.length > 0) {
          const nextCid = combat.alignmentQueue[0];
          next.pendingInteraction = {
            phase: 'COMBAT_ALIGNMENT',
            expectedActors: [next.characterToPlayer[nextCid]],
            kind: 'DIRECT_RESPONSE',
            context: {
              attacker: combat.attacker,
              defender: combat.defender,
              reason: combat.reason,
            },
          };
        } else {
          beginCombatWeaponsOrResolve(next, rng, events);
        }
        break;
      }

      case 'PLAY_COMBAT_WEAPON': {
        const combat = next.activeCombat!;
        if (command.cardId !== null) {
          const currentCid = combat.weaponQueue[0];
          const idx = actorChar.hand.findIndex((c) => c.id === command.cardId);
          const [weapon] = actorChar.hand.splice(idx, 1);
          actorChar.equippedCards.push(weapon);
          combat.playedWeapons.push({ characterId: currentCid, card: weapon });
          events.push({
            type: 'COMBAT_WEAPON_PLAYED',
            characterId: currentCid,
            cardId: weapon.id,
            bonus: weapon.combatBonus,
          });
          if (!canParticipantActInCombatWeapons(next, currentCid)) {
            combat.weaponQueue.shift();
          }
        } else {
          combat.weaponQueue.shift();
        }

        if (combat.weaponQueue.length > 0) {
          const nextCid = combat.weaponQueue[0];
          next.pendingInteraction = {
            phase: 'COMBAT_WEAPONS',
            expectedActors: [next.characterToPlayer[nextCid]],
            kind: 'DIRECT_RESPONSE',
            context: { actorCharacterId: nextCid },
          };
        } else {
          resolveActiveCombat(next, rng, events);
        }
        break;
      }

      case 'USE_SPECIAL_CARD': {
        const card = hasCardInHandOrEquipped(actorChar, command.cardId)!;
        if (card.kind === 'medical_kit') {
          const target = next.characters[command.targetCharacterId!];
          const prevStatus = getCharacterStatus(target);
          target.wounds = Math.max(0, target.wounds - 1);
          if (actorChar.characterId === 'dr_harter') {
            // Dr. Harter keeps Medical Kit face-up instead of discarding!
            const hIdx = actorChar.hand.findIndex((c) => c.id === card.id);
            if (hIdx !== -1) {
              const [kept] = actorChar.hand.splice(hIdx, 1);
              actorChar.equippedCards.push(kept);
            }
          } else {
            removeCardFromHandOrEquipped(actorChar, command.cardId);
            next.discardPile.push(card);
          }
          events.push({
            type: 'SPECIAL_CARD_USED',
            characterId: actorChar.characterId,
            cardName: card.name,
            target: target.characterId,
          });
          events.push({
            type: 'CHARACTER_HEALED',
            characterId: target.characterId,
            amount: 1,
          });
          const newStatus = getCharacterStatus(target);
          if (newStatus !== prevStatus) {
            events.push({
              type: 'CHARACTER_STATUS_CHANGED',
              characterId: target.characterId,
              status: newStatus,
              inBoat: target.inBoat,
            });
          }
          next.actionQueue.shift();
          advanceActionTurn(next, events);
        } else if (card.kind === 'parasol') {
          removeCardFromHandOrEquipped(actorChar, command.cardId);
          actorChar.equippedCards.push(card);
          events.push({
            type: 'SPECIAL_CARD_USED',
            characterId: actorChar.characterId,
            cardName: card.name,
          });
          next.actionQueue.shift();
          advanceActionTurn(next, events);
        } else if (card.kind === 'flare_gun') {
          removeCardFromHandOrEquipped(actorChar, command.cardId);
          next.discardPile.push(card);
          const count = Math.min(3, next.navigationDeck.length);
          const drawn = next.navigationDeck.splice(0, count);
          events.push({
            type: 'SPECIAL_CARD_USED',
            characterId: actorChar.characterId,
            cardName: card.name,
          });
          for (const navCard of drawn) {
            next.birds = Math.max(0, next.birds + navCard.birdDelta);
            next.navigationDeck.push(navCard);
            events.push({
              type: 'NAVIGATION_REVEALED',
              card: navCard,
              totalBirds: next.birds,
            });
            if (next.birds >= 4) {
              finishGame(next, events);
              next.rngCursor = rng.getCursor();
              return { nextState: next, events };
            }
          }
          next.actionQueue.shift();
          advanceActionTurn(next, events);
        } else if (card.kind === 'cannibalism') {
          const corpseId = command.targetCharacterId!;
          const objectionQueue = next.boatSeats.filter(
            (cid) => cid !== actorChar.characterId && isCharacterConscious(next.characters[cid]),
          );
          if (objectionQueue.length === 0) {
            executeCannibalismFeast(next, actorChar.characterId, corpseId, card.id, events);
            next.actionQueue.shift();
            advanceActionTurn(next, events);
          } else {
            next.pendingCannibalism = {
              initiator: actorChar.characterId,
              corpse: corpseId,
              cardId: card.id,
              objectionQueue,
            };
            next.phase = 'CANNIBALISM_OBJECTION';
            next.pendingInteraction = {
              phase: 'CANNIBALISM_OBJECTION',
              expectedActors: [next.characterToPlayer[objectionQueue[0]]],
              kind: 'DIRECT_RESPONSE',
              context: { initiator: actorChar.characterId, corpse: corpseId },
            };
          }
        }
        break;
      }

      case 'SELECT_NAVIGATION_CARD': {
        const idx = next.rowStack.findIndex((c) => c.id === command.cardId);
        const [selected] = next.rowStack.splice(idx, 1);
        while (next.rowStack.length > 0) {
          next.navigationDeck.push(next.rowStack.shift()!);
        }
        resolveNavigationCard(next, selected, events);
        break;
      }

      case 'RESPOND_OVERBOARD': {
        const ob = next.pendingOverboard!;
        if (command.action === 'THROW_LIFE_PRESERVER') {
          const idx = actorChar.hand.findIndex((c) => c.id === command.cardId);
          const [preserver] = actorChar.hand.splice(idx, 1);
          next.characters[command.targetCharacterId!].equippedCards.push(preserver);
          events.push({
            type: 'LIFE_PRESERVER_THROWN',
            from: actorChar.characterId,
            to: command.targetCharacterId!,
          });
        } else if (command.action === 'PLAY_CHUM') {
          const removed = removeCardFromHandOrEquipped(actorChar, command.cardId!)!;
          next.discardPile.push(removed.card);
          ob.chumTriggers += 1;
          if (next.enabledDlcs.includes('sharks_variant')) {
            next.sharkMarkers += 1;
            events.push({ type: 'SHARK_MARKERS_UPDATED', sharkMarkers: next.sharkMarkers });
          }
          events.push({
            type: 'CHUM_PLAYED',
            by: actorChar.characterId,
            victims: [...ob.inWaterCharacters],
          });
        } else {
          ob.responseQueue.shift();
        }

        const stillValid = new Set(getOverboardResponders(next, ob.inWaterCharacters));
        ob.responseQueue = ob.responseQueue.filter((cid) => stillValid.has(cid));

        if (ob.responseQueue.length > 0) {
          const nextCid = ob.responseQueue[0];
          next.pendingInteraction = {
            phase: 'OVERBOARD_RESPONSE',
            expectedActors: [next.characterToPlayer[nextCid]],
            kind: 'DIRECT_RESPONSE',
            context: {
              responderCharacterId: nextCid,
              inWaterCharacters: ob.inWaterCharacters,
            },
          };
        } else {
          resolveOverboardEffects(next, events);
        }
        break;
      }

      case 'RESPOND_THIRST': {
        const thirst = next.pendingThirst!;
        if (command.action === 'USE_WATER') {
          const removed = removeCardFromHandOrEquipped(actorChar, command.cardId!)!;
          next.discardPile.push(removed.card);
          const entry = thirst.queue.find((q) => q.characterId === command.targetCharacterId!)!;
          entry.remainingThirst -= 1;
          events.push({
            type: 'WATER_CONSUMED',
            by: actorChar.characterId,
            forCharacter: entry.characterId,
          });

          // Madame Wong SHARED_DRINK: when ANY other character uses water, Madame Wong also quenches 1 thirst if conscious & thirsty!
          if (actorChar.characterId !== 'madame_wong') {
            const wong = next.characters.madame_wong;
            if (wong && isCharacterConscious(wong)) {
              const wongThirst = thirst.queue.find(
                (q) => q.characterId === 'madame_wong' && q.remainingThirst > 0,
              );
              if (wongThirst) {
                wongThirst.remainingThirst -= 1;
                events.push({
                  type: 'WATER_CONSUMED',
                  by: 'madame_wong',
                  forCharacter: 'madame_wong',
                });
              }
            }
          }
        } else {
          thirst.responderQueue.shift();
        }

        const anyThirstLeft = thirst.queue.some((q) => q.remainingThirst > 0);
        const stillHasWater = new Set(getConsciousWaterResponders(next));
        thirst.responderQueue = thirst.responderQueue.filter((cid) => stillHasWater.has(cid));

        if (anyThirstLeft && thirst.responderQueue.length > 0) {
          const nextCid = thirst.responderQueue[0];
          next.pendingInteraction = {
            phase: 'THIRST_RESPONSE',
            expectedActors: [next.characterToPlayer[nextCid]],
            kind: 'DIRECT_RESPONSE',
            context: { responderCharacterId: nextCid },
          };
        } else {
          applyRemainingThirst(next, events);
        }
        break;
      }
    }

    next.rngCursor = rng.getCursor();
    return { nextState: next, events };
  },

  projectViewForPlayer(state: Readonly<LifeboatFullState>, playerId: string): LifeboatPlayerView {
    return projectView(state, playerId);
  },

  projectViewForSpectator(state: Readonly<LifeboatFullState>): LifeboatPlayerView {
    return projectView(state, null);
  },

  extractMatchResult(state: Readonly<LifeboatFullState>): MatchSummary | null {
    if (state.phase !== 'FINISHED') return null;
    return buildLifeboatMatchSummary(state);
  },
};
