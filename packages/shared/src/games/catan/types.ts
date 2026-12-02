import type { PendingInteraction } from '../../platform/models.js';
import type {
  CatanDevCardKind,
  CatanHarborType,
  CatanPlayerColor,
  CatanResource,
  CatanTerrain,
} from './board.js';
import type { CatanDlcId } from './dlcs.js';

export type CatanPhase =
  | 'SETUP_SETTLEMENT'
  | 'SETUP_ROAD'
  | 'ROLL_OR_DEV'
  | 'DISCARD_SEVEN'
  | 'MOVE_ROBBER'
  | 'MAIN_ACTION'
  | 'ROAD_BUILDING'
  | 'TRADE_OFFER'
  | 'FINISHED';

export interface CatanHexState {
  id: string;
  terrain: CatanTerrain;
  numberToken: number | null;
}

export interface CatanHarborState {
  slotIndex: number;
  edgeId: string;
  vertexIds: [string, string];
  type: CatanHarborType;
}

export interface CatanBuildingState {
  ownerId: string;
  kind: 'settlement' | 'city';
}

export interface CatanDevCardInstance {
  id: string;
  kind: CatanDevCardKind;
  boughtOnTurn: number;
  played: boolean;
}

export interface CatanTradeOffer {
  proposerId: string;
  give: Record<CatanResource, number>;
  want: Record<CatanResource, number>;
  declinedBy: string[];
}

export interface CatanPlayerPublicView {
  playerId: string;
  name: string;
  seatIndex: number;
  color: CatanPlayerColor;
  publicVictoryPoints: number;
  /** Only populated for the owning player or once phase === 'FINISHED' */
  totalVictoryPoints: number | null;
  resourceCount: number;
  /** Only populated for the owning player or once phase === 'FINISHED' */
  resources: Record<CatanResource, number> | null;
  devCardCount: number;
  /** Only populated for the owning player or once phase === 'FINISHED' */
  devCards: CatanDevCardInstance[] | null;
  playedKnights: number;
  longestRoadLength: number;
  harborPoints: number;
  welfareCoins: number;
  settlementsBuilt: number;
  citiesBuilt: number;
  roadsBuilt: number;
  harbors: CatanHarborType[];
  hasLongestRoad: boolean;
  hasLargestArmy: boolean;
  hasHarbormaster: boolean;
}

export interface CatanAvailableActions {
  canRollDice: boolean;
  canEndTurn: boolean;
  validSetupSettlementVertices: string[];
  validSetupRoadEdges: string[];
  mustDiscardCount: number;
  validRobberHexIds: string[];
  robberStealTargetsByHex: Record<string, string[]>;
  validBuildRoadEdges: string[];
  validBuildSettlementVertices: string[];
  validUpgradeCityVertices: string[];
  validFreeRoadEdges: string[];
  canBuyDevCard: boolean;
  playableDevCardIds: string[];
  /** Best bank trade rate per resource (2, 3, or 4) */
  bankTradeRates: Record<CatanResource, number>;
  canTradeBankGive: CatanResource[];
  canProposeTrade: boolean;
  canRespondTrade: boolean;
  canAcceptTrade: boolean;
  canCancelTrade: boolean;
  canSpendWelfare: boolean;
}

export interface CatanPlayerView {
  gameId: 'catan';
  seq: number;
  enabledDlcs: CatanDlcId[];
  phase: CatanPhase;
  turnCount: number;
  setupRound: 1 | 2 | null;
  currentTurnPlayerId: string;
  lastDice: [number, number] | null;
  robberHexId: string;
  devDeckCount: number;
  freeRoadsRemaining: number;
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
  players: CatanPlayerPublicView[];
  winnerIds: string[];
  pendingInteraction: PendingInteraction;
  availableActions: CatanAvailableActions | null;
}

export type CatanDomainEvent =
  | { type: 'GAME_STARTED'; playerIds: string[]; enabledDlcs: CatanDlcId[] }
  | { type: 'SETUP_SETTLEMENT_PLACED'; playerId: string; vertexId: string; round: 1 | 2 }
  | { type: 'SETUP_ROAD_PLACED'; playerId: string; edgeId: string }
  | { type: 'DICE_ROLLED'; playerId: string; die1: number; die2: number; total: number }
  | { type: 'RESOURCES_DISCARDED'; playerId: string; count: number }
  | { type: 'ROBBER_MOVED'; playerId: string; hexId: string; stolenFromId?: string }
  | { type: 'ROAD_BUILT'; playerId: string; edgeId: string; free?: boolean }
  | { type: 'SETTLEMENT_BUILT'; playerId: string; vertexId: string }
  | { type: 'CITY_UPGRADED'; playerId: string; vertexId: string }
  | { type: 'DEV_CARD_BOUGHT'; playerId: string }
  | { type: 'DEV_CARD_PLAYED'; playerId: string; kind: CatanDevCardKind }
  | { type: 'BANK_TRADED'; playerId: string; give: CatanResource; giveCount: number; receive: CatanResource }
  | { type: 'PLAYER_TRADED'; proposerId: string; accepterId: string }
  | { type: 'WELFARE_SPENT'; playerId: string; resource: CatanResource }
  | { type: 'GAME_FINISHED'; winnerIds: string[] };
