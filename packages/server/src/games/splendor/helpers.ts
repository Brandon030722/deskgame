import {
  GEM_COLORS,
  SPLENDOR_TRADING_POSTS,
  TOKEN_COLORS,
  type CardTier,
  type CityTile,
  type GemColor,
  type GemCostMap,
  type NobleTile,
  type SplendorAvailableActions,
  type SplendorCardAny,
  type TokenBag,
  type TokenColor,
  type TradingPostDef,
} from '@deskgame/shared';
import {
  createEmptyGemMap,
  createEmptyTokenBag,
  type SplendorFullState,
  type SplendorPlayerState,
} from './state.js';

export function getPlayerBonuses(player: Readonly<SplendorPlayerState>): GemCostMap {
  const bonuses = createEmptyGemMap();
  for (const card of player.purchasedCards) {
    if (card.bonus) {
      const count = card.deckType === 'ORIENT' ? card.bonusCount : 1;
      bonuses[card.bonus] += count;
    }
  }
  return bonuses;
}

export function getPlayerPoints(player: Readonly<SplendorPlayerState>): number {
  let total = 0;
  for (const card of player.purchasedCards) {
    total += card.points;
  }
  for (const noble of player.nobles) {
    total += noble.points;
  }
  if (player.tradingPosts.includes('tp_five_points')) {
    total += 5;
  }
  if (player.tradingPosts.includes('tp_coat_of_arms_points')) {
    total += player.tradingPosts.length;
  }
  return total;
}

export function getTotalTokens(bag: Readonly<TokenBag>): number {
  let sum = 0;
  for (const c of TOKEN_COLORS) {
    sum += bag[c];
  }
  return sum;
}

export function canCoverDeficits(
  deficits: number[],
  doubleWilds: number,
  singleWilds: number,
): boolean {
  const arr = deficits.filter((d) => d > 0);
  for (let i = 0; i < doubleWilds; i += 1) {
    arr.sort((a, b) => b - a);
    if (arr.length === 0 || arr[0] <= 0) break;
    arr[0] = Math.max(0, arr[0] - 2);
  }
  const remaining = arr.reduce((sum, d) => sum + d, 0);
  return remaining <= singleWilds;
}

export function computeCardDeficits(
  player: Readonly<SplendorPlayerState>,
  card: Readonly<SplendorCardAny>,
): number[] {
  const bonuses = getPlayerBonuses(player);
  return GEM_COLORS.map((color) => {
    const netCost = Math.max(0, card.cost[color] - bonuses[color]);
    return Math.max(0, netCost - player.tokens[color]);
  });
}

export function canAffordCard(
  player: Readonly<SplendorPlayerState>,
  card: Readonly<SplendorCardAny>,
): boolean {
  // Orient Tier 3 Discard-Bonuses card: requires sacrificing N permanent bonuses of discardColor
  if (card.deckType === 'ORIENT' && card.effect === 'DISCARD_BONUSES' && card.discardColor) {
    const bonuses = getPlayerBonuses(player);
    return bonuses[card.discardColor] >= (card.discardCount ?? 2);
  }

  // Orient Satchel cards require already owning at least 1 permanent bonus card
  if (
    card.deckType === 'ORIENT' &&
    (card.effect === 'SATCHEL' || card.effect === 'SATCHEL_CASCADE_1')
  ) {
    const totalBonuses = GEM_COLORS.reduce((s, c) => s + getPlayerBonuses(player)[c], 0);
    if (totalBonuses <= 0) {
      return false;
    }
  }

  const deficits = computeCardDeficits(player, card);
  const hasDoubleGoldPost = player.tradingPosts.includes('tp_double_gold');
  const doubleWilds =
    player.doubleGoldCards.length + (hasDoubleGoldPost ? player.tokens.gold : 0);
  const singleWilds = hasDoubleGoldPost ? 0 : player.tokens.gold;
  return canCoverDeficits(deficits, doubleWilds, singleWilds);
}

export function computeDefaultPayment(
  player: Readonly<SplendorPlayerState>,
  card: Readonly<SplendorCardAny>,
): { tokens: Partial<TokenBag>; useDoubleGoldCount: number } | null {
  if (!canAffordCard(player, card)) {
    return null;
  }
  if (card.deckType === 'ORIENT' && card.effect === 'DISCARD_BONUSES') {
    return { tokens: {}, useDoubleGoldCount: 0 };
  }

  const bonuses = getPlayerBonuses(player);
  const tokens: Partial<TokenBag> = {};
  const deficits: number[] = [];

  for (const color of GEM_COLORS) {
    const netCost = Math.max(0, card.cost[color] - bonuses[color]);
    const payColored = Math.min(player.tokens[color], netCost);
    if (payColored > 0) {
      tokens[color] = payColored;
    }
    deficits.push(netCost - payColored);
  }

  const hasDoubleGoldPost = player.tradingPosts.includes('tp_double_gold');
  // Prefer spending gold tokens before doubleGoldCards, or doubleGoldCards minimally
  let useDoubleGoldCount = 0;
  let goldUsed = 0;

  // Determine minimum doubleGoldCards needed given all available gold tokens
  const goldCap = hasDoubleGoldPost ? 2 : 1;
  for (let dg = 0; dg <= player.doubleGoldCards.length; dg += 1) {
    const remainingArr = [...deficits];
    for (let i = 0; i < dg; i += 1) {
      remainingArr.sort((a, b) => b - a);
      if (remainingArr[0] > 0) remainingArr[0] = Math.max(0, remainingArr[0] - 2);
    }
    let neededGold = 0;
    for (const d of remainingArr) {
      if (d > 0) {
        neededGold += Math.ceil(d / goldCap);
      }
    }
    if (neededGold <= player.tokens.gold) {
      useDoubleGoldCount = dg;
      goldUsed = neededGold;
      break;
    }
  }

  if (goldUsed > 0) {
    tokens.gold = goldUsed;
  }
  return { tokens, useDoubleGoldCount };
}

export function validateExplicitPayment(
  player: Readonly<SplendorPlayerState>,
  card: Readonly<SplendorCardAny>,
  explicit: Partial<Record<TokenColor, number>>,
  useDoubleGoldCount = 0,
): { valid: boolean; normalized?: Partial<TokenBag>; message?: string } {
  if (useDoubleGoldCount < 0 || useDoubleGoldCount > player.doubleGoldCards.length) {
    return { valid: false, message: '使用的双倍黄金卡数量不合法' };
  }

  const bonuses = getPlayerBonuses(player);
  const normalized: Partial<TokenBag> = {};
  const shortfalls: number[] = [];

  for (const color of GEM_COLORS) {
    const paid = explicit[color] ?? 0;
    if (!Number.isInteger(paid) || paid < 0) {
      return { valid: false, message: `支付筹码数量无效: ${color}` };
    }
    if (paid > player.tokens[color]) {
      return { valid: false, message: `玩家拥有的 ${color} 筹码不足` };
    }
    const netCost = Math.max(0, card.cost[color] - bonuses[color]);
    if (paid > netCost) {
      return { valid: false, message: `不能超额支付 ${color} 筹码` };
    }
    if (paid > 0) {
      normalized[color] = paid;
    }
    shortfalls.push(netCost - paid);
  }

  const paidGold = explicit.gold ?? 0;
  if (!Number.isInteger(paidGold) || paidGold < 0) {
    return { valid: false, message: '支付黄金筹码数量无效' };
  }
  if (paidGold > player.tokens.gold) {
    return { valid: false, message: '玩家拥有的黄金筹码不足' };
  }

  const hasDoubleGoldPost = player.tradingPosts.includes('tp_double_gold');
  const doubleWilds = useDoubleGoldCount + (hasDoubleGoldPost ? paidGold : 0);
  const singleWilds = hasDoubleGoldPost ? 0 : paidGold;

  if (!canCoverDeficits(shortfalls, doubleWilds, singleWilds)) {
    return { valid: false, message: '提供的筹码与黄金不足以支付卡牌费用' };
  }

  // Prevent blatantly overpaying gold tokens (paying more gold than strictly needed)
  if (paidGold > 0) {
    const canWithOneLessGold = canCoverDeficits(
      shortfalls,
      useDoubleGoldCount + (hasDoubleGoldPost ? paidGold - 1 : 0),
      hasDoubleGoldPost ? 0 : paidGold - 1,
    );
    if (canWithOneLessGold) {
      return { valid: false, message: '不能超额支付黄金筹码' };
    }
    normalized.gold = paidGold;
  }

  return { valid: true, normalized };
}

export function findQualifyingNobles(
  state: Readonly<SplendorFullState>,
  player: Readonly<SplendorPlayerState>,
): NobleTile[] {
  const bonuses = getPlayerBonuses(player);
  const pool = [...state.nobles, ...player.reservedNobles];
  return pool.filter((noble) =>
    GEM_COLORS.every((color) => bonuses[color] >= noble.requirements[color]),
  );
}

export function findQualifyingCities(
  state: Readonly<SplendorFullState>,
  player: Readonly<SplendorPlayerState>,
): CityTile[] {
  const points = getPlayerPoints(player);
  const bonuses = getPlayerBonuses(player);

  return state.cities.filter((city) => {
    if (points < city.minPoints) return false;
    for (const color of GEM_COLORS) {
      const req = city.requirements[color] ?? 0;
      if (bonuses[color] < req) return false;
    }
    if (city.anySameColorCount && city.anySameColorCount > 0) {
      const anyMatch = GEM_COLORS.some((color) => {
        if ((city.requirements[color] ?? 0) > 0) return false;
        return bonuses[color] >= city.anySameColorCount!;
      });
      if (!anyMatch) return false;
    }
    return true;
  });
}

export function findNewlyQualifyingTradingPosts(
  state: Readonly<SplendorFullState>,
  player: Readonly<SplendorPlayerState>,
): TradingPostDef[] {
  if (!state.enabledDlcs.includes('trading_posts')) return [];
  const bonuses = getPlayerBonuses(player);
  const hasNobleOrCity = player.nobles.length > 0 || player.cities.length > 0;

  return SPLENDOR_TRADING_POSTS.filter((tp) => {
    if (player.tradingPosts.includes(tp.id)) return false;
    if (tp.requiresNobleOrCity && !hasNobleOrCity) return false;
    return GEM_COLORS.every((c) => bonuses[c] >= (tp.requirements[c] ?? 0));
  });
}

export function isCardBlockedByOpponentStronghold(
  state: Readonly<SplendorFullState>,
  cardId: string,
  playerId: string,
): boolean {
  const sh = state.strongholdsOnMarket[cardId];
  return Boolean(sh && sh.count > 0 && sh.ownerId !== playerId);
}

export function computeSplendorWinners(state: Readonly<SplendorFullState>): string[] {
  const hasCities = state.enabledDlcs.includes('cities');
  const eligible = hasCities
    ? state.players.filter((p) => p.cities.length > 0)
    : state.players;
  const pool = eligible.length > 0 ? eligible : state.players;

  let bestPoints = -1;
  let fewestCards = Number.POSITIVE_INFINITY;
  let winners: string[] = [];

  for (const p of pool) {
    const pts = getPlayerPoints(p);
    const cardCount = p.purchasedCards.length;
    if (pts > bestPoints || (pts === bestPoints && cardCount < fewestCards)) {
      bestPoints = pts;
      fewestCards = cardCount;
      winners = [p.id];
    } else if (pts === bestPoints && cardCount === fewestCards) {
      winners.push(p.id);
    }
  }

  return winners;
}

export function getAllVisibleMarketCards(
  state: Readonly<SplendorFullState>,
  tierFilter?: CardTier,
): SplendorCardAny[] {
  const tiers: CardTier[] = tierFilter ? [tierFilter] : [1, 2, 3];
  const cards: SplendorCardAny[] = [];
  for (const t of tiers) {
    cards.push(...state.market[t].visible);
    for (const oc of state.market[t].orientVisible) {
      cards.push({ ...oc, deckType: 'ORIENT' });
    }
  }
  return cards;
}

export function computeAvailableActions(
  state: Readonly<SplendorFullState>,
  playerId: string,
): SplendorAvailableActions | null {
  if (state.phase === 'FINISHED') return null;
  if (!state.pendingInteraction.expectedActors.includes(playerId)) return null;
  const player = state.players.find((p) => p.id === playerId);
  if (!player) return null;

  const empty: SplendorAvailableActions = {
    canTakeDifferentColors: [],
    requiredDifferentCount: 0,
    canTakeSameColors: [],
    reservableMarketCardIds: [],
    reservableDeckTiers: [],
    purchasableMarketCardIds: [],
    purchasableReservedCardIds: [],
    mustDiscardCount: 0,
    selectableNobleIds: [],
    selectableCityIds: [],
    selectableBonusGemColors: [],
    selectableSatchelColors: [],
    reservableNobleIds: [],
    freeTakeCardIds: [],
    strongholdPlaceableCardIds: [],
    strongholdRemovableCardIds: [],
    canSkipStronghold: false,
    bonusPurchasableCardIds: [],
    canSkipBonusPurchase: false,
    canPass: false,
  };

  switch (state.phase) {
    case 'DISCARD_GEMS':
      return {
        ...empty,
        mustDiscardCount: Math.max(0, getTotalTokens(player.tokens) - 10),
      };

    case 'CHOOSE_NOBLE':
      return {
        ...empty,
        selectableNobleIds: findQualifyingNobles(state, player).map((n) => n.id),
      };

    case 'CHOOSE_CITY':
      return {
        ...empty,
        selectableCityIds: findQualifyingCities(state, player).map((c) => c.id),
      };

    case 'TAKE_BONUS_GEM': {
      const top = state.postActionQueue[0];
      const excluded = top?.kind === 'TAKE_BONUS_GEM' ? top.excludedColor : undefined;
      return {
        ...empty,
        selectableBonusGemColors: GEM_COLORS.filter(
          (c) => state.bank[c] > 0 && c !== excluded,
        ),
      };
    }

    case 'CHOOSE_SATCHEL_COLOR': {
      const bonuses = getPlayerBonuses(player);
      return {
        ...empty,
        selectableSatchelColors: GEM_COLORS.filter((c) => bonuses[c] > 0),
      };
    }

    case 'RESERVE_NOBLE':
      return {
        ...empty,
        reservableNobleIds: state.nobles.map((n) => n.id),
      };

    case 'TAKE_FREE_CARD': {
      const top = state.postActionQueue[0];
      const tier = top?.kind === 'TAKE_FREE_CARD' ? top.tier : 1;
      const bonuses = getPlayerBonuses(player);
      const hasBonus = GEM_COLORS.some((c) => bonuses[c] > 0);
      const freeTakeCardIds = getAllVisibleMarketCards(state, tier)
        .filter((c) => {
          if (isCardBlockedByOpponentStronghold(state, c.id, playerId)) return false;
          if (c.deckType === 'ORIENT' && c.effect === 'SATCHEL' && !hasBonus) return false;
          return true;
        })
        .map((c) => c.id);
      return {
        ...empty,
        freeTakeCardIds,
      };
    }

    case 'STRONGHOLD_ACTION': {
      const visible = getAllVisibleMarketCards(state);
      const strongholdPlaceableCardIds =
        player.remainingStrongholds > 0
          ? visible
              .filter((c) => !isCardBlockedByOpponentStronghold(state, c.id, playerId))
              .map((c) => c.id)
          : [];
      const strongholdRemovableCardIds = visible
        .filter((c) => isCardBlockedByOpponentStronghold(state, c.id, playerId))
        .map((c) => c.id);
      return {
        ...empty,
        strongholdPlaceableCardIds,
        strongholdRemovableCardIds,
        canSkipStronghold:
          strongholdPlaceableCardIds.length === 0 && strongholdRemovableCardIds.length === 0,
      };
    }

    case 'BONUS_PURCHASE':
      return {
        ...empty,
        bonusPurchasableCardIds: state.bonusPurchaseCardId ? [state.bonusPurchaseCardId] : [],
        canSkipBonusPurchase: true,
      };

    case 'MAIN_ACTION': {
      const nonEmptyGemColors = GEM_COLORS.filter((c) => state.bank[c] > 0);
      const canTakeDifferentColors = nonEmptyGemColors;
      const requiredDifferentCount = Math.min(3, nonEmptyGemColors.length);
      const canTakeSameColors = GEM_COLORS.filter((c) => state.bank[c] >= 4);

      const canReserveMore = player.reservedCards.length < 3;
      const reservableMarketCardIds: string[] = [];
      const reservableDeckTiers: Array<{ tier: CardTier; deckType: 'BASE' | 'ORIENT' }> = [];
      const purchasableMarketCardIds: string[] = [];

      for (const tier of [1, 2, 3] as const) {
        const tierState = state.market[tier];
        for (const c of getAllVisibleMarketCards(state, tier)) {
          if (isCardBlockedByOpponentStronghold(state, c.id, playerId)) {
            continue;
          }
          if (canReserveMore) {
            reservableMarketCardIds.push(c.id);
          }
          if (canAffordCard(player, c)) {
            purchasableMarketCardIds.push(c.id);
          }
        }
        if (canReserveMore && tierState.deck.length > 0) {
          reservableDeckTiers.push({ tier, deckType: 'BASE' });
        }
        if (canReserveMore && tierState.orientDeck.length > 0) {
          reservableDeckTiers.push({ tier, deckType: 'ORIENT' });
        }
      }

      const purchasableReservedCardIds = player.reservedCards
        .filter((entry) => canAffordCard(player, entry.card))
        .map((entry) => entry.card.id);

      const hasAnyMainAction =
        requiredDifferentCount > 0 ||
        canTakeSameColors.length > 0 ||
        reservableMarketCardIds.length > 0 ||
        reservableDeckTiers.length > 0 ||
        purchasableMarketCardIds.length > 0 ||
        purchasableReservedCardIds.length > 0;

      return {
        ...empty,
        canTakeDifferentColors,
        requiredDifferentCount,
        canTakeSameColors,
        reservableMarketCardIds,
        reservableDeckTiers,
        purchasableMarketCardIds,
        purchasableReservedCardIds,
        canPass: !hasAnyMainAction,
      };
    }
  }
}

export function createInitialBank(playerCount: number): TokenBag {
  const gemCount = playerCount === 2 ? 4 : playerCount === 3 ? 5 : 7;
  const bag = createEmptyTokenBag();
  for (const c of GEM_COLORS) {
    bag[c] = gemCount;
  }
  bag.gold = 5;
  return bag;
}
