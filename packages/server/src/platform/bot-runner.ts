import crypto from 'node:crypto';
import type { FastifyBaseLogger } from 'fastify';
import {
  CATAN_DICE_PIPS,
  CATAN_RESOURCES,
  CATAN_TOPOLOGY,
  totalResources,
  UNO_COLORS,
  type AvalonCommand,
  type AvalonPlayerView,
  type CatanCommand,
  type CatanPlayerView,
  type CatanResource,
  type FengshengCommand,
  type FengshengPlayerView,
  type LifeboatCommand,
  type LifeboatPlayerView,
  type RoomState,
  type SplendorCommand,
  type SplendorPlayerView,
  type UnoCard,
  type UnoColor,
  type UnoCommand,
  type UnoPlayerView,
} from '@deskgame/shared';
import type { BaseGameState, GameRegistry } from '../engine/index.js';
import type { ActiveRoomRecord, RoomManager } from './room-manager.js';

export type BotBroadcastFn = (
  record: ActiveRoomRecord,
  roomState: RoomState | undefined,
  state: BaseGameState,
  events: unknown[],
) => Promise<void>;

/**
 * Pure Client-Like Sparring Bot Scheduler.
 * Inspects only the player's masked PlayerGameView & availableActions,
 * keeping packages/server/src/games/* 100% pure and deterministic.
 */
export class BotRunner {
  private readonly scheduledKeys = new Set<string>();
  private readonly timers = new Set<ReturnType<typeof setTimeout>>();
  private readonly roomTimers = new Map<string, Set<ReturnType<typeof setTimeout>>>();
  private readonly holdTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private disposed = false;

  constructor(
    private readonly roomManager: RoomManager,
    private readonly registry: GameRegistry,
    private readonly logger: FastifyBaseLogger,
    private readonly onBroadcast: BotBroadcastFn,
    private readonly delayMs = 280,
    private readonly initialDelayMs = 4200,
  ) {}

  scheduleIfNeeded(record: ActiveRoomRecord): void {
    if (this.disposed || record.status !== 'PLAYING' || !record.gameState) return;

    const seq = record.gameState.seq;
    if (
      seq === 0 &&
      record.ceremonyPendingUsers &&
      record.ceremonyPendingUsers.size > 0
    ) {
      const remainingMs = (record.ceremonyHoldUntil ?? 0) - Date.now();
      if (remainingMs > 0) {
        if (!this.holdTimers.has(record.roomId)) {
          const holdTimer = setTimeout(() => {
            this.holdTimers.delete(record.roomId);
            if (record.ceremonyPendingUsers) {
              record.ceremonyPendingUsers.clear();
              record.ceremonyHoldUntil = 0;
            }
            this.scheduleIfNeeded(record);
          }, remainingMs + 50);
          this.holdTimers.set(record.roomId, holdTimer);
        }
        return;
      }
      record.ceremonyPendingUsers.clear();
      record.ceremonyHoldUntil = 0;
    }

    const existingHold = this.holdTimers.get(record.roomId);
    if (existingHold) {
      clearTimeout(existingHold);
      this.holdTimers.delete(record.roomId);
    }

    const expectedActors = record.gameState.pendingInteraction.expectedActors;
    const botSeats = record.seats
      .filter((s) => (s.isBot || s.userId.startsWith('bot_')) && expectedActors.includes(s.userId))
      .sort((a, b) => expectedActors.indexOf(a.userId) - expectedActors.indexOf(b.userId));

    if (botSeats.length === 0) return;

    // For UNO and Fengsheng, expectedActors[0] is always the primary turn/holder actor while later entries
    // are optional out-of-turn reaction actors (Jump-In / Catch-UNO / Decrypt / Intercept).
    // Only schedule the primary bot so bots never snipe human reaction windows or stall behind non-holders.
    if (
      (record.gameId === 'uno' || record.gameId === 'fengsheng') &&
      botSeats[0].userId !== expectedActors[0]
    ) {
      return;
    }

    // Pick first expected bot actor cleanly (RoomExecutionQueue guarantees atomic order)
    const bot = botSeats[0];
    const key = `${record.roomId}:${seq}:${bot.userId}`;
    if (this.scheduledKeys.has(key)) return;
    this.scheduledKeys.add(key);

    const waitMs =
      seq === 0
        ? record.ceremonyHoldUntil === 0
          ? 400
          : this.initialDelayMs
        : this.delayMs;
    const timer = setTimeout(() => {
      this.timers.delete(timer);
      this.roomTimers.get(record.roomId)?.delete(timer);
      void this.runBotStep(record.roomId, seq, bot.userId);
    }, waitMs);
    this.timers.add(timer);
    let rSet = this.roomTimers.get(record.roomId);
    if (!rSet) {
      rSet = new Set();
      this.roomTimers.set(record.roomId, rSet);
    }
    rSet.add(timer);
  }

  cancelRoom(roomId: string): void {
    const hold = this.holdTimers.get(roomId);
    if (hold) {
      clearTimeout(hold);
      this.holdTimers.delete(roomId);
    }
    const rSet = this.roomTimers.get(roomId);
    if (rSet) {
      for (const t of rSet) {
        clearTimeout(t);
        this.timers.delete(t);
      }
      this.roomTimers.delete(roomId);
    }
    for (const key of this.scheduledKeys) {
      if (key.startsWith(`${roomId}:`)) {
        this.scheduledKeys.delete(key);
      }
    }
  }

  private async runBotStep(roomId: string, expectedSeq: number, botUserId: string): Promise<void> {
    if (this.disposed) return;
    try {
      const record = this.roomManager.getRoomById(roomId);
      if (!record || record.status !== 'PLAYING' || !record.gameState) return;
      if (record.gameState.seq !== expectedSeq) return;
      if (!record.gameState.pendingInteraction.expectedActors.includes(botUserId)) return;

      const mod = this.registry.get(record.gameId);
      if (!mod) return;

      const view = mod.projectViewForPlayer(record.gameState, botUserId);
      const command =
        record.gameId === 'splendor'
          ? this.chooseSplendorCommand(view as SplendorPlayerView)
          : record.gameId === 'lifeboat'
            ? this.chooseLifeboatCommand(view as LifeboatPlayerView)
            : record.gameId === 'avalon'
              ? this.chooseAvalonCommand(view as AvalonPlayerView, botUserId)
              : record.gameId === 'uno'
                ? this.chooseUnoCommand(view as UnoPlayerView, botUserId)
                : record.gameId === 'catan'
                  ? this.chooseCatanCommand(view as CatanPlayerView, botUserId)
                  : record.gameId === 'fengsheng'
                    ? this.chooseFengshengCommand(view as FengshengPlayerView, botUserId)
                    : null;

      if (!command) return;

      const res = await this.roomManager.executeGameCommand(botUserId, {
        roomId,
        commandId: `bot_${crypto.randomUUID()}`,
        expectedSeq,
        command,
      });

      if (res.ack.ok && res.record && res.record.gameState) {
        await this.onBroadcast(
          res.record,
          res.roomState,
          res.record.gameState,
          res.events ?? [],
        );
        this.scheduleIfNeeded(res.record);
      }
    } catch (err) {
      this.logger.warn({ err, roomId, botUserId }, 'Bot step execution warning');
    }
  }

  private chooseSplendorCommand(view: SplendorPlayerView): SplendorCommand | null {
    const a = view.availableActions;
    if (!a) return null;

    if (view.phase === 'DISCARD_GEMS' && a.mustDiscardCount > 0) {
      const me = view.players.find((p) =>
        view.pendingInteraction.expectedActors.includes(p.id),
      );
      if (me) {
        const discard: Record<string, number> = {};
        let remaining = a.mustDiscardCount;
        for (const color of ['white', 'blue', 'green', 'red', 'black', 'gold'] as const) {
          if (remaining <= 0) break;
          const have = me.tokens[color];
          if (have > 0) {
            const take = Math.min(have, remaining);
            discard[color] = take;
            remaining -= take;
          }
        }
        return { type: 'DISCARD_GEMS', tokens: discard };
      }
    }

    if (view.phase === 'CHOOSE_NOBLE' && a.selectableNobleIds.length > 0) {
      return { type: 'CHOOSE_NOBLE', nobleId: a.selectableNobleIds[0] };
    }
    if (view.phase === 'CHOOSE_CITY' && a.selectableCityIds.length > 0) {
      return { type: 'CHOOSE_CITY', cityId: a.selectableCityIds[0] };
    }
    if (view.phase === 'TAKE_BONUS_GEM' && a.selectableBonusGemColors.length > 0) {
      return { type: 'TAKE_BONUS_GEM', color: a.selectableBonusGemColors[0] };
    }
    if (view.phase === 'CHOOSE_SATCHEL_COLOR' && a.selectableSatchelColors.length > 0) {
      return { type: 'CHOOSE_SATCHEL_COLOR', color: a.selectableSatchelColors[0] };
    }
    if (view.phase === 'RESERVE_NOBLE' && a.reservableNobleIds.length > 0) {
      return { type: 'RESERVE_NOBLE', nobleId: a.reservableNobleIds[0] };
    }
    if (view.phase === 'TAKE_FREE_CARD' && a.freeTakeCardIds.length > 0) {
      return { type: 'TAKE_FREE_CARD', cardId: a.freeTakeCardIds[0] };
    }
    if (view.phase === 'STRONGHOLD_ACTION') {
      if (a.strongholdPlaceableCardIds.length > 0) {
        return {
          type: 'STRONGHOLD_ACTION',
          action: 'PLACE',
          cardId: a.strongholdPlaceableCardIds[0],
        };
      }
      return { type: 'STRONGHOLD_ACTION', action: 'SKIP' };
    }
    if (view.phase === 'BONUS_PURCHASE') {
      if (a.bonusPurchasableCardIds.length > 0) {
        return {
          type: 'PURCHASE_CARD',
          source: 'MARKET',
          cardId: a.bonusPurchasableCardIds[0],
        };
      }
      return { type: 'SKIP_BONUS_PURCHASE' };
    }

    // MAIN_ACTION heuristics: Buy Market -> Buy Reserved -> Take 3 Different -> Take 2 Same -> Reserve -> Pass
    if (a.purchasableMarketCardIds.length > 0) {
      return {
        type: 'PURCHASE_CARD',
        source: 'MARKET',
        cardId: a.purchasableMarketCardIds[a.purchasableMarketCardIds.length - 1],
      };
    }
    if (a.purchasableReservedCardIds.length > 0) {
      return {
        type: 'PURCHASE_CARD',
        source: 'RESERVED',
        cardId: a.purchasableReservedCardIds[0],
      };
    }
    if (a.canTakeDifferentColors.length > 0 && a.requiredDifferentCount > 0) {
      return {
        type: 'TAKE_DIFFERENT_GEMS',
        colors: a.canTakeDifferentColors.slice(0, a.requiredDifferentCount),
      };
    }
    if (a.canTakeSameColors.length > 0) {
      return { type: 'TAKE_SAME_GEMS', color: a.canTakeSameColors[0] };
    }
    if (a.reservableMarketCardIds.length > 0) {
      return {
        type: 'RESERVE_CARD',
        source: { kind: 'MARKET', cardId: a.reservableMarketCardIds[0] },
      };
    }
    if (a.canPass) {
      return { type: 'PASS_TURN' };
    }
    return null;
  }

  private chooseLifeboatCommand(view: LifeboatPlayerView): LifeboatCommand | null {
    const a = view.availableActions;
    if (!a) return null;

    if (view.phase === 'QUARTERMASTER_PICK' && a.canPickProvisionIds.length > 0) {
      return { type: 'PICK_PROVISION', cardId: a.canPickProvisionIds[0] };
    }

    if (view.phase === 'ROW_CHOOSE' && a.canResolveRowChoice && view.pendingRowCards) {
      const birdCard = view.pendingRowCards.find((c) => c.birdDelta > 0) ?? view.pendingRowCards[0];
      return {
        type: 'RESOLVE_ROW_CHOICE',
        keepInRowStackIds: birdCard ? [birdCard.id] : [],
      };
    }

    if (view.phase === 'NAVIGATION_SELECT' && a.selectableNavigationIds.length > 0) {
      const sorted = [...(view.helmsmanRowStack ?? [])].sort((x, y) => y.birdDelta - x.birdDelta);
      const best = sorted[0]?.id ?? a.selectableNavigationIds[0];
      return { type: 'SELECT_NAVIGATION_CARD', cardId: best };
    }

    if (view.phase === 'TRADE_RESPONSE' && a.canRespondTrade) {
      return { type: 'RESPOND_TRADE', accept: false };
    }
    if (view.phase === 'DEMAND_RESPONSE' && a.canRespondDemand) {
      return { type: 'RESPOND_DEMAND', decision: 'FIGHT' };
    }
    if (view.phase === 'CANNIBALISM_OBJECTION' && a.canRespondCannibalism) {
      return { type: 'RESPOND_CANNIBALISM', decision: 'ALLOW' };
    }
    if (view.phase === 'COMBAT_ALIGNMENT' && a.canDeclareCombatSide) {
      return { type: 'DECLARE_COMBAT_SIDE', side: 'NEUTRAL' };
    }
    if (view.phase === 'COMBAT_WEAPONS') {
      if (a.playableCombatWeaponIds.length > 0) {
        return { type: 'PLAY_COMBAT_WEAPON', cardId: a.playableCombatWeaponIds[0] };
      }
      if (a.canPassCombatWeapon) {
        return { type: 'PLAY_COMBAT_WEAPON', cardId: null };
      }
    }
    if (view.phase === 'OVERBOARD_RESPONSE' && a.canPassOverboard) {
      return { type: 'RESPOND_OVERBOARD', action: 'PASS' };
    }
    if (view.phase === 'THIRST_RESPONSE') {
      if (a.usableWaterCardIds.length > 0 && a.thirstyTargets.length > 0) {
        const myThirst =
          a.thirstyTargets.find((t) => t.characterId === view.myCharacterId) ?? a.thirstyTargets[0];
        return {
          type: 'RESPOND_THIRST',
          action: 'USE_WATER',
          cardId: a.usableWaterCardIds[0],
          targetCharacterId: myThirst.characterId,
        };
      }
      if (a.canPassThirst) {
        return { type: 'RESPOND_THIRST', action: 'PASS' };
      }
    }

    if (view.phase === 'ACTION_TURN') {
      if (a.canEquipCardIds.length > 0) {
        return { type: 'EQUIP_CARD', cardId: a.canEquipCardIds[0] };
      }
      if (a.canStartRow) {
        return { type: 'START_ROW' };
      }
      if (a.canDoNothing) {
        return { type: 'DO_NOTHING' };
      }
    }

    return null;
  }

  private chooseAvalonCommand(
    view: AvalonPlayerView,
    botUserId: string,
  ): AvalonCommand | null {
    const a = view.availableActions;
    if (!a) return null;

    if (view.phase === 'TEAM_PROPOSAL' && a.canProposeTeam) {
      const evilSeenIds = new Set(
        view.myVision.filter((v) => v.tag === 'EVIL_ALLY').map((v) => v.playerId),
      );
      const preferredOrder = view.players
        .slice()
        .sort((x, y) => {
          const xSelf = x.playerId === botUserId ? 0 : 1;
          const ySelf = y.playerId === botUserId ? 0 : 1;
          if (xSelf !== ySelf) return xSelf - ySelf;
          // Good bots avoid known EVIL_ALLY; Merlin avoids seen evil; Evil bots prefer teammates sometimes
          const xKnownEvil = evilSeenIds.has(x.playerId) ? 1 : 0;
          const yKnownEvil = evilSeenIds.has(y.playerId) ? 1 : 0;
          if (view.myAlignment === 'GOOD' && xKnownEvil !== yKnownEvil) {
            return xKnownEvil - yKnownEvil;
          }
          return x.seatIndex - y.seatIndex;
        })
        .map((p) => p.playerId);

      const picked = preferredOrder.slice(0, a.requiredTeamSize);
      const excaliburCandidate = picked.find((id) => id !== botUserId);
      return {
        type: 'PROPOSE_TEAM',
        teamIds: picked,
        ...(a.requiresExcaliburAssignment && excaliburCandidate
          ? { excaliburHolderId: excaliburCandidate }
          : {}),
      };
    }

    if (view.phase === 'TEAM_VOTE' && a.canVoteTeam) {
      if (view.voteTrack >= 4 && view.myAlignment === 'GOOD') {
        return { type: 'VOTE_TEAM', vote: 'APPROVE' };
      }
      if (view.proposedTeamIds.includes(botUserId)) {
        return { type: 'VOTE_TEAM', vote: 'APPROVE' };
      }
      // Approve Quest 1 by default so early table flows briskly
      if (view.currentQuestIndex === 0) {
        return { type: 'VOTE_TEAM', vote: 'APPROVE' };
      }
      if (view.myAlignment === 'GOOD') {
        const evilSeenIds = new Set(
          view.myVision.filter((v) => v.tag === 'EVIL_ALLY').map((v) => v.playerId),
        );
        const hasSeenEvilOnTeam = view.proposedTeamIds.some((id) => evilSeenIds.has(id));
        return { type: 'VOTE_TEAM', vote: hasSeenEvilOnTeam ? 'REJECT' : 'APPROVE' };
      }
      return {
        type: 'VOTE_TEAM',
        vote: view.voteTrack >= 3 ? 'APPROVE' : 'REJECT',
      };
    }

    if (view.phase === 'QUEST_EXECUTION' && a.canSubmitQuestCard) {
      if (view.myAlignment === 'EVIL' && a.allowedQuestCards.includes('FAIL')) {
        return { type: 'SUBMIT_QUEST_CARD', result: 'FAIL' };
      }
      return { type: 'SUBMIT_QUEST_CARD', result: 'SUCCESS' };
    }

    if (view.phase === 'EXCALIBUR_CHOICE' && a.canUseExcalibur) {
      return { type: 'USE_EXCALIBUR', targetPlayerId: null };
    }

    if (view.phase === 'LADY_OF_THE_LAKE' && a.canUseLadyOfLake && a.ladyTargetIds.length > 0) {
      return { type: 'USE_LADY_OF_LAKE', targetPlayerId: a.ladyTargetIds[0] };
    }

    if (view.phase === 'ASSASSINATE_MERLIN' && a.canAssassinate && a.assassinateTargetIds.length > 0) {
      const allyIds = new Set(
        view.myVision.filter((v) => v.tag === 'EVIL_ALLY').map((v) => v.playerId),
      );
      const target =
        a.assassinateTargetIds.find((id) => !allyIds.has(id)) ?? a.assassinateTargetIds[0];
      return { type: 'ASSASSINATE', targetPlayerId: target };
    }

    return null;
  }

  private pickBestUnoColor(hand: UnoCard[], excludeCardId?: string): UnoColor {
    const counts: Record<UnoColor, number> = { red: 0, yellow: 0, green: 0, blue: 0 };
    for (const card of hand) {
      if (card.id === excludeCardId || card.color === 'wild') continue;
      counts[card.color] += 1;
    }
    let best: UnoColor = UNO_COLORS[0];
    let bestCount = -1;
    for (const c of UNO_COLORS) {
      if (counts[c] > bestCount) {
        best = c;
        bestCount = counts[c];
      }
    }
    return best;
  }

  private chooseUnoCommand(view: UnoPlayerView, botUserId: string): UnoCommand | null {
    const a = view.availableActions;
    if (!a) return null;
    if (view.currentTurnPlayerId !== botUserId) return null;

    const mySeat = view.players.find((p) => p.playerId === botUserId);
    const myHand: UnoCard[] = mySeat?.hand ?? [];

    if (view.phase === 'CHOOSE_SWAP_TARGET' && a.swapTargetIds.length > 0) {
      const candidates = view.players
        .filter((p) => a.swapTargetIds.includes(p.playerId))
        .sort((x, y) => x.handCount - y.handCount);
      return {
        type: 'CHOOSE_SWAP_TARGET',
        targetPlayerId: candidates[0]?.playerId ?? a.swapTargetIds[0],
      };
    }

    if (view.phase === 'DRAWN_PLAY_OR_PASS') {
      if (a.canPlayDrawnCard && view.drawnCardId) {
        const drawn = myHand.find((c) => c.id === view.drawnCardId);
        if (drawn) {
          return {
            type: 'PLAY_DRAWN_CARD',
            ...(drawn.color === 'wild'
              ? { chosenColor: this.pickBestUnoColor(myHand, drawn.id) }
              : {}),
            declareUno: myHand.length === 2,
          };
        }
      }
      if (a.canPassAfterDraw) {
        return { type: 'PASS_AFTER_DRAW' };
      }
    }

    if (view.phase === 'PENALTY_RESPONSE') {
      if (a.stackableCardIds.length > 0) {
        const stackCards = myHand
          .filter((c) => a.stackableCardIds.includes(c.id))
          .sort((x, y) => (x.kind === 'draw_two' ? 0 : 1) - (y.kind === 'draw_two' ? 0 : 1));
        const pick = stackCards[0];
        if (pick) {
          return {
            type: 'PLAY_CARD',
            cardId: pick.id,
            ...(pick.color === 'wild'
              ? { chosenColor: this.pickBestUnoColor(myHand, pick.id) }
              : {}),
            declareUno: myHand.length === 2,
          };
        }
      }
      if (a.canChallengeWild4 && view.turnCount % 5 === 0) {
        return { type: 'CHALLENGE_WILD4' };
      }
      if (a.canAcceptPenalty) {
        return { type: 'ACCEPT_PENALTY' };
      }
    }

    if (view.phase === 'PLAY_TURN') {
      if (a.playableCardIds.length > 0) {
        const playable = myHand.filter((c) => a.playableCardIds.includes(c.id));
        const rankCard = (c: UnoCard): number => {
          if (c.kind === 'draw_two') return 90;
          if (c.kind === 'skip' || c.kind === 'reverse') return 80;
          if (c.kind === 'number') return 40 + (c.value ?? 0);
          if (c.kind === 'wild') return 15;
          return 5; // save wild_draw_four for emergencies
        };
        playable.sort((x, y) => rankCard(y) - rankCard(x));
        const best = playable[0];
        if (best) {
          return {
            type: 'PLAY_CARD',
            cardId: best.id,
            ...(best.color === 'wild'
              ? { chosenColor: this.pickBestUnoColor(myHand, best.id) }
              : {}),
            declareUno: myHand.length === 2,
          };
        }
      }
      if (a.canDraw) {
        return { type: 'DRAW_CARD' };
      }
    }

    return null;
  }

  private scoreCatanVertex(view: CatanPlayerView, vertexId: string): number {
    const topo = CATAN_TOPOLOGY.vertexById[vertexId];
    if (!topo) return 0;
    let score = 0;
    const seenTerrains = new Set<string>();
    for (const hId of topo.hexIds) {
      const hex = view.hexes.find((h) => h.id === hId);
      if (!hex || !hex.numberToken) continue;
      score += CATAN_DICE_PIPS[hex.numberToken] ?? 0;
      seenTerrains.add(hex.terrain);
    }
    return score + seenTerrains.size * 1.4;
  }

  private chooseCatanCommand(view: CatanPlayerView, botUserId: string): CatanCommand | null {
    const a = view.availableActions;
    if (!a) return null;

    const me = view.players.find((p) => p.playerId === botUserId);
    const myRes = me?.resources ?? { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 };

    if (view.phase === 'DISCARD_SEVEN' && a.mustDiscardCount > 0) {
      const discard: Partial<Record<CatanResource, number>> = {};
      let rem = a.mustDiscardCount;
      const ordered = [...CATAN_RESOURCES].sort((x, y) => myRes[y] - myRes[x]);
      for (const r of ordered) {
        if (rem <= 0) break;
        const take = Math.min(myRes[r], rem);
        if (take > 0) {
          discard[r] = take;
          rem -= take;
        }
      }
      return { type: 'DISCARD_RESOURCES', resources: discard };
    }

    if (view.phase === 'TRADE_OFFER' && view.activeTrade) {
      if (a.canRespondTrade) {
        const fair =
          a.canAcceptTrade &&
          totalResources(view.activeTrade.give) >= totalResources(view.activeTrade.want);
        return { type: 'RESPOND_TRADE', accept: fair };
      }
      if (a.canCancelTrade) {
        return { type: 'CANCEL_TRADE' };
      }
      return null;
    }

    if (view.currentTurnPlayerId !== botUserId) return null;

    if (view.phase === 'SETUP_SETTLEMENT' && a.validSetupSettlementVertices.length > 0) {
      const best = [...a.validSetupSettlementVertices].sort(
        (x, y) => this.scoreCatanVertex(view, y) - this.scoreCatanVertex(view, x),
      )[0];
      return { type: 'PLACE_SETUP_SETTLEMENT', vertexId: best };
    }

    if (view.phase === 'SETUP_ROAD' && a.validSetupRoadEdges.length > 0) {
      return { type: 'PLACE_SETUP_ROAD', edgeId: a.validSetupRoadEdges[0] };
    }

    if (view.phase === 'MOVE_ROBBER' && a.validRobberHexIds.length > 0) {
      const ranked = [...a.validRobberHexIds].sort((hA, hB) => {
        const tA = (a.robberStealTargetsByHex[hA]?.length ?? 0) > 0 ? 100 : 0;
        const tB = (a.robberStealTargetsByHex[hB]?.length ?? 0) > 0 ? 100 : 0;
        const pA = CATAN_DICE_PIPS[view.hexes.find((h) => h.id === hA)?.numberToken ?? 0] ?? 0;
        const pB = CATAN_DICE_PIPS[view.hexes.find((h) => h.id === hB)?.numberToken ?? 0] ?? 0;
        return tB + pB - (tA + pA);
      });
      const chosenHex = ranked[0];
      const targets = a.robberStealTargetsByHex[chosenHex] ?? [];
      return {
        type: 'MOVE_ROBBER',
        hexId: chosenHex,
        ...(targets[0] ? { stealTargetId: targets[0] } : {}),
      };
    }

    if (view.phase === 'ROLL_OR_DEV') {
      if (a.playableDevCardIds.length > 0) {
        const robbedTopo = CATAN_TOPOLOGY.hexById[view.robberHexId];
        const blocksMe = robbedTopo?.vertexIds.some((vId) => view.buildings[vId]?.ownerId === botUserId);
        if (blocksMe) {
          return { type: 'PLAY_DEV_CARD', cardId: a.playableDevCardIds[0] };
        }
      }
      if (a.canRollDice) return { type: 'ROLL_DICE' };
    }

    if (view.phase === 'ROAD_BUILDING' && a.validFreeRoadEdges.length > 0) {
      return { type: 'PLACE_FREE_ROAD', edgeId: a.validFreeRoadEdges[0] };
    }

    if (view.phase === 'MAIN_ACTION') {
      if (a.validUpgradeCityVertices.length > 0) {
        const best = [...a.validUpgradeCityVertices].sort(
          (x, y) => this.scoreCatanVertex(view, y) - this.scoreCatanVertex(view, x),
        )[0];
        return { type: 'UPGRADE_CITY', vertexId: best };
      }

      if (a.validBuildSettlementVertices.length > 0) {
        const best = [...a.validBuildSettlementVertices].sort(
          (x, y) => this.scoreCatanVertex(view, y) - this.scoreCatanVertex(view, x),
        )[0];
        return { type: 'BUILD_SETTLEMENT', vertexId: best };
      }

      if (a.playableDevCardIds.length > 0 && me?.devCards) {
        const card = me.devCards.find((c) => a.playableDevCardIds.includes(c.id));
        if (card) {
          const scarcest = [...CATAN_RESOURCES].sort((x, y) => myRes[x] - myRes[y]);
          if (card.kind === 'year_of_plenty') {
            return {
              type: 'PLAY_DEV_CARD',
              cardId: card.id,
              targetResource: scarcest[0],
              secondResource: scarcest[1],
            };
          }
          if (card.kind === 'monopoly') {
            return { type: 'PLAY_DEV_CARD', cardId: card.id, targetResource: scarcest[0] };
          }
          return { type: 'PLAY_DEV_CARD', cardId: card.id };
        }
      }

      if (a.validBuildRoadEdges.length > 0 && (me?.roadsBuilt ?? 0) < 9) {
        return { type: 'BUILD_ROAD', edgeId: a.validBuildRoadEdges[0] };
      }

      if (a.canBuyDevCard) {
        return { type: 'BUY_DEV_CARD' };
      }

      if (a.canSpendWelfare) {
        const scarcest = [...CATAN_RESOURCES].sort((x, y) => myRes[x] - myRes[y])[0];
        return { type: 'SPEND_WELFARE', resource: scarcest };
      }

      if (a.canTradeBankGive.length > 0) {
        const surplus = a.canTradeBankGive.find((r) => myRes[r] >= a.bankTradeRates[r] + 1);
        const scarcest = [...CATAN_RESOURCES].sort((x, y) => myRes[x] - myRes[y])[0];
        if (surplus && scarcest && surplus !== scarcest && myRes[scarcest] === 0) {
          return { type: 'TRADE_BANK', give: surplus, receive: scarcest };
        }
      }

      if (a.canEndTurn) {
        return { type: 'END_TURN' };
      }
    }

    return null;
  }

  private chooseFengshengCommand(
    view: FengshengPlayerView,
    botUserId: string,
  ): FengshengCommand | null {
    const a = view.availableActions;
    if (!a) return null;

    const me = view.players.find((p) => p.playerId === botUserId);
    if (!me || !me.alive) return null;
    const myHand = me.hand ?? [];
    const myFaction = me.faction;

    if (a.canRevealCharacter) {
      return { type: 'REVEAL_CHARACTER' };
    }

    const isKnownAlly = (pid: string): boolean => {
      if (!myFaction || myFaction === 'green') return false;
      return view.probedFactions[pid] === myFaction;
    };
    const isKnownEnemy = (pid: string): boolean => {
      const f = view.probedFactions[pid];
      if (!f || !myFaction) return false;
      return f !== myFaction;
    };

    if (view.phase === 'ACTION_PHASE' && view.currentTurnPlayerId === botUserId) {
      // Tactical action cards when we have hand margin (>= 3 cards)
      if (a.playableActionCardIds.length > 0 && myHand.length >= 3) {
        const playableCards = myHand.filter((c) => a.playableActionCardIds.includes(c.id));

        const burnCard = playableCards.find((c) => c.action === 'burn');
        if (burnCard && a.burnTargetIds.includes(botUserId)) {
          return { type: 'PLAY_ACTION_CARD', cardId: burnCard.id, targetPlayerId: botUserId };
        }

        const probeCard = playableCards.find((c) => c.action === 'probe');
        if (probeCard) {
          const unprobed = a.aliveTargetIds.find((id) => !view.probedFactions[id]);
          if (unprobed) {
            return { type: 'PLAY_ACTION_CARD', cardId: probeCard.id, targetPlayerId: unprobed };
          }
        }

        const lockCard = playableCards.find((c) => c.action === 'lock');
        const hasBlack = myHand.some((c) => c.id !== lockCard?.id && c.color === 'black');
        if (lockCard && hasBlack && a.aliveTargetIds.length > 0) {
          const target =
            a.aliveTargetIds.find((id) => isKnownEnemy(id)) ?? a.aliveTargetIds[0];
          return { type: 'PLAY_ACTION_CARD', cardId: lockCard.id, targetPlayerId: target };
        }
      }

      // Send 1 intel card
      const sendable = myHand.filter((c) => a.sendableIntelCardIds.includes(c.id));
      if (sendable.length > 0) {
        const knownAllyId = a.aliveTargetIds.find((id) => isKnownAlly(id));
        const knownEnemyId = a.aliveTargetIds.find((id) => isKnownEnemy(id));

        // Prefer sending black intel to enemies or own color to allies / table
        const scored = [...sendable].sort((x, y) => {
          const score = (c: (typeof sendable)[number]): number => {
            if (c.color === 'black' && c.delivery === 'telegraph' && knownEnemyId) return 95;
            if (myFaction && c.color === myFaction && c.delivery === 'telegraph' && knownAllyId)
              return 90;
            if (c.color === 'black' && c.delivery === 'doc') return 70;
            if (myFaction && c.color === myFaction && c.delivery !== 'open') return 65;
            if (c.color === 'black' && c.delivery === 'telegraph') return 60;
            if (c.delivery === 'open' && c.color === 'black') return 20;
            return 45;
          };
          return score(y) - score(x);
        });

        const chosen = scored[0];
        if (chosen.delivery === 'telegraph') {
          let targetId = a.aliveTargetIds[0];
          if (myFaction && chosen.color === myFaction && knownAllyId) {
            targetId = knownAllyId;
          } else if (chosen.color === 'black') {
            targetId =
              knownEnemyId ??
              [...a.aliveTargetIds].sort((idA, idB) => {
                const pA = view.players.find((p) => p.playerId === idA);
                const pB = view.players.find((p) => p.playerId === idB);
                return (pB?.blackIntel.length ?? 0) - (pA?.blackIntel.length ?? 0);
              })[0];
          }
          return { type: 'SEND_INTEL', cardId: chosen.id, targetPlayerId: targetId };
        }

        return { type: 'SEND_INTEL', cardId: chosen.id };
      }
    }

    if (view.phase === 'INTEL_PASSING' && view.inTransit?.currentHolderId === botUserId) {
      const revealed = view.inTransit.revealedCard;
      if (revealed) {
        if (revealed.color === 'black') {
          if (a.transferCardIds.length > 0 && a.transferTargetIds.length > 0) {
            const target =
              a.transferTargetIds.find((id) => isKnownEnemy(id)) ?? a.transferTargetIds[0];
            return {
              type: 'TRANSFER_INTEL',
              cardId: a.transferCardIds[0],
              targetPlayerId: target,
            };
          }
          if (a.canPassIntel) return { type: 'PASS_INTEL' };
          if (a.canReceiveIntel) return { type: 'RECEIVE_INTEL' };
        }

        const wantIt =
          (myFaction === 'red' && revealed.color === 'red') ||
          (myFaction === 'blue' && revealed.color === 'blue') ||
          myFaction === 'green';

        if (wantIt && a.canReceiveIntel) return { type: 'RECEIVE_INTEL' };
        if (a.canPassIntel) return { type: 'PASS_INTEL' };
        if (a.canReceiveIntel) return { type: 'RECEIVE_INTEL' };
      } else {
        if (a.decryptCardIds.length > 0) {
          return { type: 'DECRYPT_INTEL', cardId: a.decryptCardIds[0] };
        }
        if (a.canPassIntel && me.blackIntel.length >= 2) {
          return { type: 'PASS_INTEL' };
        }
        if (a.canPassIntel && (view.turnCount + me.seatIndex) % 3 === 0) {
          return { type: 'PASS_INTEL' };
        }
        if (a.canReceiveIntel) return { type: 'RECEIVE_INTEL' };
      }
    }

    return null;
  }

  dispose(): void {
    this.disposed = true;
    for (const t of this.timers) {
      clearTimeout(t);
    }
    this.timers.clear();
    for (const t of this.holdTimers.values()) {
      clearTimeout(t);
    }
    this.holdTimers.clear();
  }
}
