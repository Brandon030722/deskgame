import type {
  CardTier,
  CityTile,
  GemColor,
  GemCostMap,
  NobleTile,
  OrientCard,
  PendingInteraction,
  SplendorCardAny,
  SplendorDlcId,
  SplendorPhase,
  TokenBag,
  TradingPostId,
} from '@deskgame/shared';

export interface SplendorReservedEntry {
  card: SplendorCardAny;
  deckType: 'BASE' | 'ORIENT';
  isBlind: boolean;
}

export interface SplendorPlayerState {
  id: string;
  name: string;
  seatIndex: number;
  tokens: TokenBag;
  purchasedCards: SplendorCardAny[];
  reservedCards: SplendorReservedEntry[];
  nobles: NobleTile[];
  reservedNobles: NobleTile[];
  cities: CityTile[];
  doubleGoldCards: OrientCard[];
  tradingPosts: TradingPostId[];
  remainingStrongholds: number;
}

export interface SplendorTierState {
  visible: SplendorCardAny[];
  deck: SplendorCardAny[];
  orientVisible: OrientCard[];
  orientDeck: OrientCard[];
}

export type SplendorPostAction =
  | { kind: 'CHOOSE_SATCHEL_COLOR'; cardId: string }
  | { kind: 'RESERVE_NOBLE' }
  | { kind: 'TAKE_FREE_CARD'; tier: 1 | 2 }
  | { kind: 'TAKE_BONUS_GEM'; reason: 'BUY_EXTRA' | 'SAME_EXTRA'; excludedColor?: GemColor }
  | { kind: 'STRONGHOLD_ACTION' };

export interface PendingMarketRefill {
  tier: CardTier;
  deckType: 'BASE' | 'ORIENT';
}

export interface SplendorFullState {
  gameId: 'splendor';
  seq: number;
  rngSeed: number;
  rngCursor: number;
  enabledDlcs: SplendorDlcId[];
  phase: SplendorPhase;
  round: number;
  currentTurnIndex: number;
  finalRoundTriggered: boolean;
  bank: TokenBag;
  nobles: NobleTile[];
  cities: CityTile[];
  tradingPostOwners: Record<TradingPostId, string[]>;
  strongholdsOnMarket: Record<string, { ownerId: string; count: number }>;
  market: Record<CardTier, SplendorTierState>;
  players: SplendorPlayerState[];
  postActionQueue: SplendorPostAction[];
  pendingRefills: PendingMarketRefill[];
  bonusPurchaseCardId: string | null;
  winnerIds: string[];
  pendingInteraction: PendingInteraction;
}

export function createEmptyGemMap(): GemCostMap {
  return { white: 0, blue: 0, green: 0, red: 0, black: 0 };
}

export function createEmptyTokenBag(): TokenBag {
  return { white: 0, blue: 0, green: 0, red: 0, black: 0, gold: 0 };
}

export function createEmptyTradingPostOwners(): Record<TradingPostId, string[]> {
  return {
    tp_extra_gem_on_buy: [],
    tp_bonus_gem_on_same: [],
    tp_double_gold: [],
    tp_five_points: [],
    tp_coat_of_arms_points: [],
  };
}
