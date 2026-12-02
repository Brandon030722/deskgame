import type { PendingInteraction } from '../../platform/models.js';
import type { UnoCard, UnoColor } from './cards.js';
import type { UnoDlcId } from './dlcs.js';

export type UnoPhase =
  | 'PLAY_TURN'
  | 'DRAWN_PLAY_OR_PASS'
  | 'PENALTY_RESPONSE'
  | 'CHOOSE_SWAP_TARGET'
  | 'FINISHED';

export type UnoDirection = 1 | -1;

export interface UnoPlayerPublicSeat {
  playerId: string;
  name: string;
  seatIndex: number;
  handCount: number;
  saidUno: boolean;
  /** True when player has 1 card and forgot to declare UNO (catchable for +2!) */
  unoVulnerable: boolean;
  eliminated: boolean;
  /** Only populated for the owning player, or for everyone once phase === 'FINISHED' */
  hand: UnoCard[] | null;
}

export interface UnoAvailableActions {
  playableCardIds: string[];
  canDraw: boolean;
  canPlayDrawnCard: boolean;
  drawnCardNeedsColor: boolean;
  canPassAfterDraw: boolean;
  canAcceptPenalty: boolean;
  canChallengeWild4: boolean;
  stackableCardIds: string[];
  swapTargetIds: string[];
  canCallUno: boolean;
  catchableUnoTargetIds: string[];
  jumpInCardIds: string[];
}

export interface UnoPlayerView {
  gameId: 'uno';
  seq: number;
  enabledDlcs: UnoDlcId[];
  phase: UnoPhase;
  turnCount: number;
  direction: UnoDirection;
  currentTurnPlayerId: string;
  activeColor: UnoColor;
  topDiscard: UnoCard;
  recentDiscards: UnoCard[];
  drawPileCount: number;
  discardPileCount: number;
  pendingDrawCount: number;
  pendingDrawKind: 'draw_two' | 'wild_draw_four' | null;
  lastActionNote: string;
  drawnCardId: string | null;
  pendingInteraction: PendingInteraction;
  players: UnoPlayerPublicSeat[];
  winnerIds: string[];
  availableActions: UnoAvailableActions | null;
}

export type UnoDomainEvent =
  | { type: 'GAME_STARTED'; playerIds: string[]; enabledDlcs: UnoDlcId[] }
  | {
      type: 'CARD_PLAYED';
      playerId: string;
      card: UnoCard;
      activeColor: UnoColor;
      isJumpIn?: boolean;
    }
  | { type: 'DIRECTION_REVERSED'; direction: UnoDirection }
  | { type: 'PLAYER_SKIPPED'; playerId: string }
  | { type: 'CARDS_DRAWN'; playerId: string; count: number; reason: 'VOLUNTARY' | 'PENALTY' | 'CATCH_UNO' | 'CHALLENGE' }
  | { type: 'UNO_CALLED'; playerId: string }
  | { type: 'UNO_CAUGHT'; catcherId: string; targetId: string }
  | {
      type: 'WILD4_CHALLENGED';
      challengerId: string;
      offenderId: string;
      wasBluffing: boolean;
      penalizedPlayerId: string;
      drawCount: number;
    }
  | { type: 'HANDS_SWAPPED'; playerA: string; playerB: string }
  | { type: 'HANDS_ROTATED'; direction: UnoDirection }
  | { type: 'PLAYER_ELIMINATED'; playerId: string }
  | { type: 'GAME_FINISHED'; winnerIds: string[] };
