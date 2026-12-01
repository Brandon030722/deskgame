import type { PendingInteraction } from '../../platform/models.js';
import type { CharacterAbility, CharacterId, NavigationCard, ProvisionCard } from './cards.js';
import type { LifeboatDlcId, WeatherCard } from './dlcs.js';

export type LifeboatPhase =
  | 'QUARTERMASTER_PICK'
  | 'ACTION_TURN'
  | 'TRADE_RESPONSE'
  | 'ROW_CHOOSE'
  | 'DEMAND_RESPONSE'
  | 'CANNIBALISM_OBJECTION'
  | 'COMBAT_ALIGNMENT'
  | 'COMBAT_WEAPONS'
  | 'NAVIGATION_SELECT'
  | 'OVERBOARD_RESPONSE'
  | 'THIRST_RESPONSE'
  | 'FINISHED';

export type CharacterHealthStatus = 'CONSCIOUS' | 'UNCONSCIOUS' | 'DEAD';

export interface LifeboatCharacterPublicView {
  characterId: CharacterId;
  playerId: string;
  playerName: string;
  name: string;
  size: number;
  survivalPoints: number;
  ability: CharacterAbility;
  seatIndex: number;
  inBoat: boolean;
  wounds: number;
  status: CharacterHealthStatus;
  rowedThisTurn: boolean;
  foughtThisTurn: boolean;
  drankThisTurn: boolean;
  equippedCards: ProvisionCard[];
  handCount: number;
  /** Only populated for the owning player, or for all players once phase === 'FINISHED' */
  hand: ProvisionCard[] | null;
  loveTarget: CharacterId | null;
  hateTarget: CharacterId | null;
}

export interface LifeboatCombatPublicView {
  reason: 'SEAT_CHANGE' | 'MUG' | 'CANNIBALISM';
  attackerId: CharacterId;
  defenderId: CharacterId;
  attackerSupporters: CharacterId[];
  defenderSupporters: CharacterId[];
  neutralCharacters: CharacterId[];
  attackerTotalStrength: number;
  defenderTotalStrength: number;
  /** Weapons played specifically during this combat (face-up) */
  playedWeapons: Array<{ characterId: CharacterId; card: ProvisionCard }>;
}

export interface LifeboatAvailableActions {
  canPickProvisionIds: string[];
  canEquipCardIds: string[];
  canGiveCards: boolean;
  canProposeTrade: boolean;
  canRespondTrade: boolean;
  canDoNothing: boolean;
  canStartRow: boolean;
  canResolveRowChoice: boolean;
  changeableSeatTargets: CharacterId[];
  muggableTargets: Array<{
    characterId: CharacterId;
    canStealHand: boolean;
    stealableEquippedIds: string[];
  }>;
  usableSpecialCards: Array<{
    cardId: string;
    kind: 'medical_kit' | 'parasol' | 'flare_gun' | 'cannibalism';
    validTargets: CharacterId[];
  }>;
  drinkableLiquidCourageIds: string[];
  canShareLiquidCourage: boolean;
  canRespondCannibalism: boolean;
  canRespondDemand: boolean;
  canDeclareCombatSide: boolean;
  playableCombatWeaponIds: string[];
  canPassCombatWeapon: boolean;
  selectableNavigationIds: string[];
  canThrowLifePreserverTargets: CharacterId[];
  playableChumCardIds: string[];
  canPassOverboard: boolean;
  usableWaterCardIds: string[];
  thirstyTargets: Array<{ characterId: CharacterId; remainingThirst: number }>;
  canPassThirst: boolean;
}

export interface LifeboatPlayerView {
  gameId: 'lifeboat';
  seq: number;
  enabledDlcs: LifeboatDlcId[];
  day: number;
  phase: LifeboatPhase;
  birds: number;
  sharkMarkers: number;
  currentWeather: WeatherCard | null;
  myCharacterId: CharacterId | null;
  provisionsRemainingCount: number;
  navigationRemainingCount: number;
  rowStackCount: number;
  discardCount: number;
  boatSeats: CharacterId[];
  lostAtSeaCharacters: CharacterId[];
  characters: LifeboatCharacterPublicView[];
  pendingInteraction: PendingInteraction;
  /** Only visible to the active quartermaster picker */
  quartermasterPool: ProvisionCard[] | null;
  /** Only visible to the active rower choosing row cards */
  pendingRowCards: NavigationCard[] | null;
  /** Only visible to the helmsman choosing a navigation card */
  helmsmanRowStack: NavigationCard[] | null;
  activeCombat: LifeboatCombatPublicView | null;
  activeNavigationCard: NavigationCard | null;
  pendingOverboardCharacters: CharacterId[];
  pendingThirstQueue: Array<{ characterId: CharacterId; remainingThirst: number }>;
  winnerIds: string[];
  availableActions: LifeboatAvailableActions | null;
}

export type LifeboatDomainEvent =
  | { type: 'GAME_STARTED'; day: number; boatSeats: CharacterId[] }
  | { type: 'QUARTERMASTER_STARTED'; day: number; count: number }
  | { type: 'PROVISION_PICKED'; characterId: CharacterId }
  | { type: 'CARD_EQUIPPED'; characterId: CharacterId; cardId: string; cardName: string }
  | { type: 'CARD_GIVEN'; from: CharacterId; to: CharacterId }
  | { type: 'TRADE_COMPLETED'; from: CharacterId; to: CharacterId }
  | { type: 'ROWED'; characterId: CharacterId; keptCount: number }
  | { type: 'SEAT_CHANGED'; charA: CharacterId; charB: CharacterId }
  | { type: 'MUG_SUCCEEDED'; attacker: CharacterId; target: CharacterId; cardName: string | null }
  | {
      type: 'COMBAT_STARTED';
      reason: 'SEAT_CHANGE' | 'MUG' | 'CANNIBALISM';
      attacker: CharacterId;
      defender: CharacterId;
    }
  | { type: 'LIQUID_COURAGE_DRUNK'; characterId: CharacterId; shared: boolean }
  | { type: 'CANNIBALISM_RESOLVED'; initiator: CharacterId; corpse: CharacterId; healedCharacters: CharacterId[] }
  | { type: 'WEATHER_REVEALED'; day: number; weather: WeatherCard }
  | { type: 'SHARK_MARKERS_UPDATED'; sharkMarkers: number }
  | {
      type: 'COMBAT_SIDE_DECLARED';
      characterId: CharacterId;
      side: 'ATTACKER' | 'DEFENDER' | 'NEUTRAL';
    }
  | { type: 'COMBAT_WEAPON_PLAYED'; characterId: CharacterId; cardId: string; bonus: number }
  | {
      type: 'COMBAT_RESOLVED';
      winnerSide: 'ATTACKER' | 'DEFENDER';
      attackerStrength: number;
      defenderStrength: number;
      woundedCharacters: CharacterId[];
    }
  | { type: 'SPECIAL_CARD_USED'; characterId: CharacterId; cardName: string; target?: CharacterId }
  | { type: 'NAVIGATION_REVEALED'; card: NavigationCard; totalBirds: number }
  | { type: 'CHARACTER_OVERBOARD'; characterId: CharacterId }
  | { type: 'LIFE_PRESERVER_THROWN'; from: CharacterId; to: CharacterId }
  | { type: 'CHUM_PLAYED'; by: CharacterId; victims: CharacterId[] }
  | { type: 'CHARACTER_DAMAGED'; characterId: CharacterId; amount: number; source: string }
  | { type: 'CHARACTER_HEALED'; characterId: CharacterId; amount: number }
  | { type: 'WATER_CONSUMED'; by: CharacterId; forCharacter: CharacterId }
  | { type: 'CHARACTER_STATUS_CHANGED'; characterId: CharacterId; status: CharacterHealthStatus; inBoat: boolean }
  | { type: 'GAME_FINISHED'; winnerIds: string[]; totalBirds: number };
