import type {
  UnoCard,
  UnoColor,
  UnoDirection,
  UnoDlcId,
  UnoPhase,
} from '@deskgame/shared';
import type { BaseGameState } from '../../engine/types.js';

export interface UnoPlayerState {
  id: string;
  name: string;
  seatIndex: number;
  hand: UnoCard[];
  saidUno: boolean;
  /** True right after dropping to 1 card without declaring UNO, until caught or next turn finishes */
  unoVulnerable: boolean;
  eliminated: boolean;
}

export interface UnoFullState extends BaseGameState {
  gameId: 'uno';
  enabledDlcs: UnoDlcId[];
  phase: UnoPhase;
  turnCount: number;
  direction: UnoDirection;
  currentTurnPlayerId: string;
  activeColor: UnoColor;
  drawPile: UnoCard[];
  discardPile: UnoCard[];
  pendingDrawCount: number;
  pendingDrawKind: 'draw_two' | 'wild_draw_four' | null;
  /** For official +4 challenge verification */
  wild4Challenge: {
    offenderId: string;
    wasBluffing: boolean;
  } | null;
  /** Card just drawn during voluntary DRAW_CARD that may be played immediately */
  drawnCardId: string | null;
  lastActionNote: string;
  players: UnoPlayerState[];
  winnerIds: string[];
}
