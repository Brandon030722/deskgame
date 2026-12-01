import {
  LIFEBOAT_CHARACTER_BY_ID,
  type CharacterHealthStatus,
  type CharacterId,
  type LifeboatDlcId,
  type LifeboatPhase,
  type NavigationCard,
  type PendingInteraction,
  type ProvisionCard,
  type WeatherCard,
} from '@deskgame/shared';

export interface LifeboatCharacterState {
  characterId: CharacterId;
  playerId: string;
  playerName: string;
  inBoat: boolean;
  wounds: number;
  rowedThisTurn: boolean;
  foughtThisTurn: boolean;
  drankThisTurn: boolean;
  hand: ProvisionCard[];
  equippedCards: ProvisionCard[];
  loveTarget: CharacterId;
  hateTarget: CharacterId;
}

export interface PendingTradeState {
  proposer: CharacterId;
  target: CharacterId;
  offeredCardIds: string[];
  requestedCardIds: string[];
}

export interface PendingRowState {
  rower: CharacterId;
  drawnCards: NavigationCard[];
}

export interface PendingDemandState {
  reason: 'SEAT_CHANGE' | 'MUG';
  attacker: CharacterId;
  target: CharacterId;
  mugSource?: 'EQUIPPED' | 'HAND';
  mugEquippedCardId?: string;
}

export interface PendingCannibalismState {
  initiator: CharacterId;
  corpse: CharacterId;
  cardId: string;
  objectionQueue: CharacterId[];
}

export interface ActiveCombatState {
  reason: 'SEAT_CHANGE' | 'MUG' | 'CANNIBALISM';
  attacker: CharacterId;
  defender: CharacterId;
  mugSource?: 'EQUIPPED' | 'HAND';
  mugEquippedCardId?: string;
  cannibalismCorpse?: CharacterId;
  cannibalismCardId?: string;
  alignmentQueue: CharacterId[];
  attackerSupporters: CharacterId[];
  defenderSupporters: CharacterId[];
  neutralCharacters: CharacterId[];
  weaponQueue: CharacterId[];
  playedWeapons: Array<{ characterId: CharacterId; card: ProvisionCard }>;
}

export interface PendingOverboardState {
  remainingCharacters: CharacterId[];
  inWaterCharacters: CharacterId[];
  responseQueue: CharacterId[];
  chumTriggers: number;
}

export interface PendingThirstState {
  queue: Array<{ characterId: CharacterId; remainingThirst: number }>;
  responderQueue: CharacterId[];
}

export interface LifeboatFullState {
  gameId: 'lifeboat';
  seq: number;
  rngSeed: number;
  rngCursor: number;
  enabledDlcs: LifeboatDlcId[];
  day: number;
  phase: LifeboatPhase;
  birds: number;
  sharkMarkers: number;
  weatherDeck: WeatherCard[];
  currentWeather: WeatherCard | null;
  activeCharacterIds: CharacterId[];
  boatSeats: CharacterId[];
  lostAtSeaCharacters: CharacterId[];
  characters: Record<CharacterId, LifeboatCharacterState>;
  playerToCharacter: Record<string, CharacterId>;
  characterToPlayer: Record<CharacterId, string>;
  provisionsDeck: ProvisionCard[];
  navigationDeck: NavigationCard[];
  rowStack: NavigationCard[];
  discardPile: ProvisionCard[];
  quartermasterQueue: CharacterId[];
  quartermasterPool: ProvisionCard[];
  actionQueue: CharacterId[];
  pendingTrade: PendingTradeState | null;
  pendingRow: PendingRowState | null;
  pendingDemand: PendingDemandState | null;
  pendingCannibalism: PendingCannibalismState | null;
  activeCombat: ActiveCombatState | null;
  activeNavigationCard: NavigationCard | null;
  pendingOverboard: PendingOverboardState | null;
  pendingThirst: PendingThirstState | null;
  winnerIds: string[];
  pendingInteraction: PendingInteraction;
}

export function getCharacterStatus(char: Readonly<LifeboatCharacterState>): CharacterHealthStatus {
  const def = LIFEBOAT_CHARACTER_BY_ID[char.characterId];
  if (char.wounds < def.size) return 'CONSCIOUS';
  if (char.wounds === def.size) return 'UNCONSCIOUS';
  return 'DEAD';
}

export function isCharacterAlive(char: Readonly<LifeboatCharacterState>): boolean {
  return getCharacterStatus(char) !== 'DEAD';
}

export function isCharacterConscious(char: Readonly<LifeboatCharacterState>): boolean {
  return char.inBoat && getCharacterStatus(char) === 'CONSCIOUS';
}
