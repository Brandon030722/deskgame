import type { PendingInteraction } from '../../platform/models.js';
import type {
  FengshengCard,
  FengshengCharacterId,
  FengshengDelivery,
  FengshengFaction,
} from './cards.js';
import type { FengshengDlcId } from './dlcs.js';

export type FengshengPhase = 'ACTION_PHASE' | 'INTEL_PASSING' | 'FINISHED';

export interface FengshengInTransitIntel {
  senderId: string;
  currentHolderId: string;
  delivery: FengshengDelivery;
  /** True when card is face-up (open delivery) OR visible to this viewer (sender / decrypted / gu_xiaomeng) */
  revealedCard: FengshengCard | null;
  passedByIds: string[];
  returnedToSender: boolean;
}

export interface FengshengPlayerPublicView {
  playerId: string;
  name: string;
  seatIndex: number;
  alive: boolean;
  /** Visible if characterRevealed, or to self, or when FINISHED */
  characterId: FengshengCharacterId | null;
  characterRevealed: boolean;
  /** Only populated for self, dead players, probed players (private), or FINISHED */
  faction: FengshengFaction | null;
  handCount: number;
  /** Only populated for self or when FINISHED */
  hand: FengshengCard[] | null;
  /** Public received intel stacked in front of this player */
  redIntel: FengshengCard[];
  blueIntel: FengshengCard[];
  blackIntel: FengshengCard[];
  locked: boolean;
  diverted: boolean;
}

export interface FengshengAvailableActions {
  canRevealCharacter: boolean;
  playableActionCardIds: string[];
  burnTargetIds: string[];
  aliveTargetIds: string[];
  sendableIntelCardIds: string[];
  canReceiveIntel: boolean;
  canPassIntel: boolean;
  decryptCardIds: string[];
  interceptCardIds: string[];
  transferCardIds: string[];
  transferTargetIds: string[];
}

export interface FengshengPlayerView {
  gameId: 'fengsheng';
  seq: number;
  enabledDlcs: FengshengDlcId[];
  phase: FengshengPhase;
  turnCount: number;
  currentTurnPlayerId: string;
  deckCount: number;
  discardCount: number;
  eliminatedCount: number;
  lastActionNote: string;
  inTransit: FengshengInTransitIntel | null;
  /** Private intel hints gathered via Probe (playerId -> revealed faction) */
  probedFactions: Record<string, FengshengFaction>;
  players: FengshengPlayerPublicView[];
  winnerIds: string[];
  winningFaction: FengshengFaction | null;
  pendingInteraction: PendingInteraction;
  availableActions: FengshengAvailableActions | null;
}

export type FengshengDomainEvent =
  | { type: 'GAME_STARTED'; playerIds: string[]; enabledDlcs: FengshengDlcId[] }
  | { type: 'CHARACTER_REVEALED'; playerId: string; characterId: FengshengCharacterId }
  | { type: 'ACTION_PLAYED'; playerId: string; action: string; targetPlayerId: string }
  | { type: 'INTEL_SENT'; senderId: string; delivery: FengshengDelivery; holderId: string }
  | { type: 'INTEL_PASSED'; playerId: string; nextHolderId: string }
  | { type: 'INTEL_RECEIVED'; playerId: string; card: FengshengCard }
  | { type: 'INTEL_DECRYPTED'; playerId: string }
  | { type: 'INTEL_INTERCEPTED'; playerId: string; card: FengshengCard }
  | { type: 'INTEL_TRANSFERRED'; playerId: string; targetPlayerId: string }
  | { type: 'PLAYER_ELIMINATED'; playerId: string; faction: FengshengFaction }
  | { type: 'GAME_FINISHED'; winnerIds: string[]; winningFaction: FengshengFaction | null };
