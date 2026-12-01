import type { PendingInteraction } from '../../platform/models.js';
import type { CardTier, DevelopmentCard, GemColor, GemCostMap, NobleTile, TokenBag } from './cards.js';
import type { CityTile, OrientCard, SplendorDlcId, TradingPostId } from './dlcs.js';

export type SplendorPhase =
  | 'MAIN_ACTION'
  | 'DISCARD_GEMS'
  | 'CHOOSE_NOBLE'
  | 'CHOOSE_CITY'
  | 'TAKE_BONUS_GEM'
  | 'CHOOSE_SATCHEL_COLOR'
  | 'RESERVE_NOBLE'
  | 'TAKE_FREE_CARD'
  | 'STRONGHOLD_ACTION'
  | 'BONUS_PURCHASE'
  | 'FINISHED';

export type SplendorCardAny =
  | ({ deckType: 'BASE' } & DevelopmentCard)
  | ({ deckType: 'ORIENT' } & OrientCard);

export interface MarketCardStrongholdView {
  ownerId: string | null;
  count: number;
}

export type SplendorReservedCardView =
  | {
      masked: false;
      isBlind: boolean;
      deckType: 'BASE' | 'ORIENT';
      card: SplendorCardAny;
    }
  | {
      masked: true;
      isBlind: true;
      deckType: 'BASE' | 'ORIENT';
      tier: CardTier;
    };

export interface SplendorPlayerPublicView {
  id: string;
  name: string;
  seatIndex: number;
  tokens: TokenBag;
  bonuses: GemCostMap;
  points: number;
  purchasedCards: SplendorCardAny[];
  reservedCards: SplendorReservedCardView[];
  nobles: NobleTile[];
  reservedNobles: NobleTile[];
  cities: CityTile[];
  doubleGoldCards: OrientCard[];
  tradingPosts: TradingPostId[];
  remainingStrongholds: number;
}

export interface SplendorAvailableActions {
  canTakeDifferentColors: GemColor[];
  requiredDifferentCount: number;
  canTakeSameColors: GemColor[];
  reservableMarketCardIds: string[];
  reservableDeckTiers: Array<{ tier: CardTier; deckType: 'BASE' | 'ORIENT' }>;
  purchasableMarketCardIds: string[];
  purchasableReservedCardIds: string[];
  mustDiscardCount: number;
  selectableNobleIds: string[];
  selectableCityIds: string[];
  selectableBonusGemColors: GemColor[];
  selectableSatchelColors: GemColor[];
  reservableNobleIds: string[];
  freeTakeCardIds: string[];
  strongholdPlaceableCardIds: string[];
  strongholdRemovableCardIds: string[];
  canSkipStronghold: boolean;
  bonusPurchasableCardIds: string[];
  canSkipBonusPurchase: boolean;
  canPass: boolean;
}

export interface SplendorPlayerView {
  gameId: 'splendor';
  seq: number;
  enabledDlcs: SplendorDlcId[];
  phase: SplendorPhase;
  round: number;
  finalRoundTriggered: boolean;
  currentTurnPlayerId: string;
  pendingInteraction: PendingInteraction;
  bank: TokenBag;
  nobles: NobleTile[];
  cities: CityTile[];
  tradingPostOwners: Record<TradingPostId, string[]>;
  strongholdsOnMarket: Record<string, MarketCardStrongholdView>;
  market: Record<
    CardTier,
    {
      visibleCards: DevelopmentCard[];
      deckRemainingCount: number;
      orientVisibleCards: OrientCard[];
      orientDeckRemainingCount: number;
    }
  >;
  players: SplendorPlayerPublicView[];
  winnerIds: string[];
  availableActions: SplendorAvailableActions | null;
}

export type SplendorDomainEvent =
  | { type: 'GAME_STARTED'; playerIds: string[]; enabledDlcs: SplendorDlcId[] }
  | { type: 'GEMS_TAKEN'; playerId: string; tokens: Partial<TokenBag> }
  | { type: 'GEMS_DISCARDED'; playerId: string; tokens: Partial<TokenBag> }
  | {
      type: 'CARD_RESERVED';
      playerId: string;
      tier: CardTier;
      deckType: 'BASE' | 'ORIENT';
      isBlind: boolean;
      cardId: string | null;
      receivedGold: boolean;
    }
  | {
      type: 'CARD_PURCHASED';
      playerId: string;
      cardId: string;
      source: 'MARKET' | 'RESERVED' | 'FREE_CASCADE' | 'STRONGHOLD_BONUS';
      paid: Partial<TokenBag>;
      pointsEarned: number;
    }
  | { type: 'NOBLE_VISITED'; playerId: string; nobleId: string; nobleName: string }
  | { type: 'NOBLE_RESERVED'; playerId: string; nobleId: string; nobleName: string }
  | { type: 'CITY_CLAIMED'; playerId: string; cityId: string; cityName: string }
  | { type: 'TRADING_POST_CLAIMED'; playerId: string; tradingPostId: TradingPostId; name: string }
  | { type: 'SATCHEL_PAIRED'; playerId: string; cardId: string; color: GemColor }
  | { type: 'STRONGHOLD_PLACED'; playerId: string; cardId: string; newCount: number }
  | { type: 'STRONGHOLD_REMOVED'; playerId: string; cardId: string; previousOwnerId: string }
  | { type: 'FINAL_ROUND_TRIGGERED'; triggeredByPlayerId: string }
  | { type: 'TURN_PASSED'; playerId: string }
  | { type: 'GAME_FINISHED'; winnerIds: string[] };
