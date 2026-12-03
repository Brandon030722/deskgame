import type {
  FengshengCard,
  FengshengCharacterId,
  FengshengDelivery,
  FengshengDlcId,
  FengshengFaction,
  FengshengPhase,
} from '@deskgame/shared';
import type { BaseGameState } from '../../engine/types.js';

export interface FengshengPlayerState {
  id: string;
  name: string;
  seatIndex: number;
  alive: boolean;
  faction: FengshengFaction;
  characterId: FengshengCharacterId;
  characterRevealed: boolean;
  hand: FengshengCard[];
  redIntel: FengshengCard[];
  blueIntel: FengshengCard[];
  blackIntel: FengshengCard[];
  locked: boolean;
  diverted: boolean;
}

export interface FengshengInTransitState {
  senderId: string;
  currentHolderId: string;
  card: FengshengCard;
  delivery: FengshengDelivery;
  decryptedByIds: string[];
  passedByIds: string[];
  returnedToSender: boolean;
}

export interface FengshengFullState extends BaseGameState {
  gameId: 'fengsheng';
  enabledDlcs: FengshengDlcId[];
  phase: FengshengPhase;
  turnCount: number;
  currentTurnPlayerId: string;
  drawPile: FengshengCard[];
  discardPile: FengshengCard[];
  eliminatedCount: number;
  lastActionNote: string;
  inTransit: FengshengInTransitState | null;
  /** actorId -> { targetPlayerId -> targetFaction } */
  probedFactions: Record<string, Record<string, FengshengFaction>>;
  players: FengshengPlayerState[];
  winnerIds: string[];
  winningFaction: FengshengFaction | null;
}
