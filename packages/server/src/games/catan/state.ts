import type {
  CatanBuildingState,
  CatanDevCardInstance,
  CatanDevCardKind,
  CatanDlcId,
  CatanHarborState,
  CatanHexState,
  CatanPhase,
  CatanPlayerColor,
  CatanResource,
  CatanTradeOffer,
  PendingInteraction,
} from '@deskgame/shared';
import type { BaseGameState } from '../../engine/types.js';

export interface CatanPlayerState {
  id: string;
  name: string;
  seatIndex: number;
  color: CatanPlayerColor;
  resources: Record<CatanResource, number>;
  devCards: CatanDevCardInstance[];
  playedKnights: number;
  welfareCoins: number;
}

export interface CatanFullState extends BaseGameState {
  gameId: 'catan';
  seq: number;
  rngSeed: number;
  rngCursor: number;
  enabledDlcs: CatanDlcId[];
  phase: CatanPhase;
  turnCount: number;
  /** Snake setup index 0 .. 2*playerCount - 1 */
  setupStepIndex: number;
  lastSetupSettlementVertexId: string | null;
  currentTurnPlayerId: string;
  lastDice: [number, number] | null;
  robberHexId: string;
  robberReturnPhase: 'ROLL_OR_DEV' | 'MAIN_ACTION';
  devCardPlayedThisTurn: boolean;
  freeRoadsRemaining: number;
  devDeck: CatanDevCardKind[];
  nextDevCardSeq: number;
  longestRoadOwnerId: string | null;
  largestArmyOwnerId: string | null;
  harbormasterOwnerId: string | null;
  activeTrade: CatanTradeOffer | null;
  pendingDiscardPlayerIds: string[];
  lastActionNote: string;
  hexes: CatanHexState[];
  harbors: CatanHarborState[];
  buildings: Record<string, CatanBuildingState>;
  roads: Record<string, string>;
  players: CatanPlayerState[];
  winnerIds: string[];
  pendingInteraction: PendingInteraction;
}
