import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Anchor,
  ArrowLeftRight,
  Castle,
  Check,
  Coins,
  Crown,
  Dices,
  Hammer,
  Handshake,
  Home,
  Maximize2,
  Route,
  Shield,
  Skull,
  Sparkles,
  Swords,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  CATAN_DICE_PIPS,
  CATAN_DLC_BY_ID,
  CATAN_RESOURCE_LABELS,
  CATAN_RESOURCES,
  CATAN_TOPOLOGY,
  emptyResourceBundle,
  pickDeterministicChibiAvatar,
  totalResources,
  type CatanCommand,
  type CatanDevCardInstance,
  type CatanPlayerPublicView,
  type CatanPlayerView,
  type CatanResource,
} from '@deskgame/shared';
import {
  CATAN_DEV_CARD_META,
  CATAN_PLAYER_COLOR_META,
  CATAN_RESOURCE_META,
  CATAN_TERRAIN_TILE_IMG,
  CATAN_TERRAIN_VISUAL,
  CatanDiceFace,
  CatanResourceIcon,
  CatanSvgCity,
  CatanSvgHarborGlyph,
  CatanSvgRobber,
  CatanSvgSettlement,
} from '../../design/CatanIcons';
import { tip } from '../../design/GameTooltip';
import type { GameStageProps } from '../types';

type BuildMode = 'none' | 'road' | 'settlement' | 'city';

function hexPolygonPoints(cx: number, cy: number, size: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 6; i += 1) {
    const angle = ((60 * i - 30) * Math.PI) / 180;
    pts.push(`${(cx + size * Math.cos(angle)).toFixed(1)},${(cy + size * Math.sin(angle)).toFixed(1)}`);
  }
  return pts.join(' ');
}

export function CatanStage({
  view,
  myPlayerId,
  isSpectator,
  commandPending,
  playerAvatars,
  dispatchCommand,
}: GameStageProps<CatanPlayerView, CatanCommand>) {
  const [buildMode, setBuildMode] = useState<BuildMode>('none');
  const [bankModalOpen, setBankModalOpen] = useState(false);
  const [bankGive, setBankGive] = useState<CatanResource>('wood');
  const [bankReceive, setBankReceive] = useState<CatanResource>('brick');

  const [tradeModalOpen, setTradeModalOpen] = useState(false);
  const [tradeGive, setTradeGive] = useState<Record<CatanResource, number>>(emptyResourceBundle);
  const [tradeWant, setTradeWant] = useState<Record<CatanResource, number>>(emptyResourceBundle);

  const [welfareModalOpen, setWelfareModalOpen] = useState(false);
  const [discardBundle, setDiscardBundle] = useState<Record<CatanResource, number>>(emptyResourceBundle);
  const [robberStealHexId, setRobberStealHexId] = useState<string | null>(null);
  const [devModalCard, setDevModalCard] = useState<CatanDevCardInstance | null>(null);
  const [devRes1, setDevRes1] = useState<CatanResource>('wheat');
  const [devRes2, setDevRes2] = useState<CatanResource>('ore');

  // Interactive Map Pan & Zoom (Mouse Wheel, Trackpad Pinch, Touch Two-Finger Pinch & Drag Pan)
  const boardContainerRef = useRef<HTMLDivElement | null>(null);
  const [mapTransform, setMapTransform] = useState({ scale: 1, x: 0, y: 0 });
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartRef = useRef<{ dist: number; scale: number; midX: number; midY: number; x: number; y: number } | null>(null);
  const dragStartRef = useRef<{ ptrX: number; ptrY: number; x: number; y: number } | null>(null);
  const didPanRef = useRef(false);

  const clampPan = useCallback((scale: number, x: number, y: number) => {
    const maxOffset = Math.max(0, (scale - 1) * 320 + 60);
    return {
      scale,
      x: Math.max(-maxOffset, Math.min(maxOffset, x)),
      y: Math.max(-maxOffset, Math.min(maxOffset, y)),
    };
  }, []);

  const zoomByFactor = useCallback(
    (factor: number, clientX?: number, clientY?: number) => {
      setMapTransform((prev) => {
        const nextScale = Math.max(0.85, Math.min(2.8, Math.round(prev.scale * factor * 1000) / 1000));
        if (nextScale === prev.scale) return prev;
        const container = boardContainerRef.current;
        if (container && clientX !== undefined && clientY !== undefined) {
          const rect = container.getBoundingClientRect();
          const cx = clientX - (rect.left + rect.width / 2);
          const cy = clientY - (rect.top + rect.height / 2);
          const ratio = nextScale / prev.scale;
          const nx = cx - (cx - prev.x) * ratio;
          const ny = cy - (cy - prev.y) * ratio;
          return clampPan(nextScale, nx, ny);
        }
        return clampPan(nextScale, prev.x, prev.y);
      });
    },
    [clampPan],
  );

  useEffect(() => {
    const el = boardContainerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      // Supports both standard mouse wheel and trackpad pinch (ctrlKey === true)
      const sensitivity = e.ctrlKey ? 0.01 : 0.0018;
      const factor = Math.exp(-e.deltaY * sensitivity);
      zoomByFactor(factor, e.clientX, e.clientY);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [zoomByFactor]);

  const handleBoardPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Ignore clicks on zoom toolbar buttons
    if ((e.target as HTMLElement).closest('button')) return;
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    didPanRef.current = false;

    if (activePointersRef.current.size === 2) {
      const [p1, p2] = [...activePointersRef.current.values()];
      const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y) || 1;
      pinchStartRef.current = {
        dist,
        scale: mapTransform.scale,
        midX: (p1.x + p2.x) / 2,
        midY: (p1.y + p2.y) / 2,
        x: mapTransform.x,
        y: mapTransform.y,
      };
      dragStartRef.current = null;
    } else if (activePointersRef.current.size === 1) {
      dragStartRef.current = {
        ptrX: e.clientX,
        ptrY: e.clientY,
        x: mapTransform.x,
        y: mapTransform.y,
      };
    }
  };

  const handleBoardPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!activePointersRef.current.has(e.pointerId)) return;
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointersRef.current.size === 2 && pinchStartRef.current) {
      const [p1, p2] = [...activePointersRef.current.values()];
      const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y) || 1;
      const midX = (p1.x + p2.x) / 2;
      const midY = (p1.y + p2.y) / 2;
      const start = pinchStartRef.current;
      const nextScale = Math.max(0.85, Math.min(2.8, start.scale * (dist / start.dist)));
      const dx = midX - start.midX;
      const dy = midY - start.midY;
      didPanRef.current = true;
      setMapTransform(clampPan(nextScale, start.x + dx, start.y + dy));
      return;
    }

    if (activePointersRef.current.size === 1 && dragStartRef.current) {
      const dx = e.clientX - dragStartRef.current.ptrX;
      const dy = e.clientY - dragStartRef.current.ptrY;
      if (Math.hypot(dx, dy) > 6) {
        didPanRef.current = true;
        setMapTransform((prev) => clampPan(prev.scale, dragStartRef.current!.x + dx, dragStartRef.current!.y + dy));
      }
    }
  };

  const handleBoardPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size < 2) {
      pinchStartRef.current = null;
    }
    if (activePointersRef.current.size === 0) {
      dragStartRef.current = null;
      window.setTimeout(() => {
        didPanRef.current = false;
      }, 40);
    }
  };

  const actions = view.availableActions;
  const resolveAvatar = (pid: string) =>
    playerAvatars?.[pid] || pickDeterministicChibiAvatar(pid);

  const { mySeat, opponents } = useMemo(() => {
    const idx = isSpectator
      ? 0
      : Math.max(
          0,
          view.players.findIndex((p) => p.playerId === myPlayerId),
        );
    const rotated = [...view.players.slice(idx), ...view.players.slice(0, idx)];
    return {
      mySeat: rotated[0],
      opponents: rotated.slice(1),
    };
  }, [view.players, myPlayerId, isSpectator]);

  const leftOpponents = opponents.slice(0, 2);
  const rightOpponent = opponents[2] ?? null;

  const playerById = useMemo(
    () => Object.fromEntries(view.players.map((p) => [p.playerId, p])),
    [view.players],
  );

  const isMyExpected = !isSpectator && view.pendingInteraction.expectedActors.includes(myPlayerId);
  const isMyTurn = !isSpectator && view.currentTurnPlayerId === myPlayerId;
  const myResources = mySeat?.resources ?? emptyResourceBundle();
  const myDevCards = (mySeat?.devCards ?? []).filter((c) => !c.played);

  // Active interactive sets on the board
  const activeSettlementVertices = useMemo(() => {
    if (!actions) return new Set<string>();
    if (view.phase === 'SETUP_SETTLEMENT') return new Set(actions.validSetupSettlementVertices);
    if (view.phase === 'MAIN_ACTION' && buildMode === 'settlement') {
      return new Set(actions.validBuildSettlementVertices);
    }
    return new Set<string>();
  }, [actions, view.phase, buildMode]);

  const activeCityVertices = useMemo(() => {
    if (!actions || view.phase !== 'MAIN_ACTION' || buildMode !== 'city') return new Set<string>();
    return new Set(actions.validUpgradeCityVertices);
  }, [actions, view.phase, buildMode]);

  const activeRoadEdges = useMemo(() => {
    if (!actions) return new Set<string>();
    if (view.phase === 'SETUP_ROAD') return new Set(actions.validSetupRoadEdges);
    if (view.phase === 'ROAD_BUILDING') return new Set(actions.validFreeRoadEdges);
    if (view.phase === 'MAIN_ACTION' && buildMode === 'road') {
      return new Set(actions.validBuildRoadEdges);
    }
    return new Set<string>();
  }, [actions, view.phase, buildMode]);

  const activeRobberHexes = useMemo(() => {
    if (!actions || view.phase !== 'MOVE_ROBBER') return new Set<string>();
    return new Set(actions.validRobberHexIds);
  }, [actions, view.phase]);

  const handleVertexClick = (vertexId: string) => {
    if (commandPending || isSpectator || didPanRef.current) return;
    if (view.phase === 'SETUP_SETTLEMENT' && activeSettlementVertices.has(vertexId)) {
      void dispatchCommand({ type: 'PLACE_SETUP_SETTLEMENT', vertexId });
      return;
    }
    if (view.phase === 'MAIN_ACTION' && buildMode === 'settlement' && activeSettlementVertices.has(vertexId)) {
      setBuildMode('none');
      void dispatchCommand({ type: 'BUILD_SETTLEMENT', vertexId });
      return;
    }
    if (view.phase === 'MAIN_ACTION' && buildMode === 'city' && activeCityVertices.has(vertexId)) {
      setBuildMode('none');
      void dispatchCommand({ type: 'UPGRADE_CITY', vertexId });
    }
  };

  const handleEdgeClick = (edgeId: string) => {
    if (commandPending || isSpectator || didPanRef.current) return;
    if (view.phase === 'SETUP_ROAD' && activeRoadEdges.has(edgeId)) {
      void dispatchCommand({ type: 'PLACE_SETUP_ROAD', edgeId });
      return;
    }
    if (view.phase === 'ROAD_BUILDING' && activeRoadEdges.has(edgeId)) {
      void dispatchCommand({ type: 'PLACE_FREE_ROAD', edgeId });
      return;
    }
    if (view.phase === 'MAIN_ACTION' && buildMode === 'road' && activeRoadEdges.has(edgeId)) {
      setBuildMode('none');
      void dispatchCommand({ type: 'BUILD_ROAD', edgeId });
    }
  };

  const handleHexClick = (hexId: string) => {
    if (commandPending || isSpectator || didPanRef.current) return;
    if (view.phase !== 'MOVE_ROBBER' || !activeRobberHexes.has(hexId)) return;
    const targets = actions?.robberStealTargetsByHex[hexId] ?? [];
    if (targets.length <= 1) {
      void dispatchCommand({
        type: 'MOVE_ROBBER',
        hexId,
        ...(targets[0] ? { stealTargetId: targets[0] } : {}),
      });
    } else {
      setRobberStealHexId(hexId);
    }
  };

  const handlePlayDevCardClick = (card: CatanDevCardInstance) => {
    if (commandPending || isSpectator) return;
    if (!actions?.playableDevCardIds.includes(card.id)) return;
    if (card.kind === 'knight' || card.kind === 'road_building') {
      void dispatchCommand({ type: 'PLAY_DEV_CARD', cardId: card.id });
    } else if (card.kind === 'year_of_plenty' || card.kind === 'monopoly') {
      setDevModalCard(card);
    }
  };

  const openBankTrade = () => {
    const firstGive = actions?.canTradeBankGive[0] ?? 'wood';
    setBankGive(firstGive);
    setBankReceive(CATAN_RESOURCES.find((r) => r !== firstGive) ?? 'brick');
    setBankModalOpen(true);
  };

  const openPlayerTrade = () => {
    setTradeGive(emptyResourceBundle());
    setTradeWant(emptyResourceBundle());
    setTradeModalOpen(true);
  };

  const renderOpponentCard = (seat: CatanPlayerPublicView) => {
    const active =
      view.phase !== 'FINISHED' &&
      view.pendingInteraction.expectedActors.includes(seat.playerId);
    const cMeta = CATAN_PLAYER_COLOR_META[seat.color];

    return (
      <div
        key={seat.playerId}
        className={`relative rounded-2xl border-2 p-3 backdrop-blur-md transition-all ${
          active
            ? 'turn-spotlight-gold border-amber-300 bg-[#0d2b38]/94'
            : 'border-amber-300/25 bg-[#071c27]/84 shadow-[0_10px_28px_rgba(0,0,0,0.65)]'
        }`}
      >
        {active && (
          <span className="absolute -top-3 right-3 z-20 inline-flex items-center gap-1 rounded-full border border-amber-200 bg-gradient-to-r from-amber-400 to-yellow-300 px-2.5 py-0.5 text-xs font-black text-stone-950 shadow">
            <Zap className="h-3 w-3 fill-stone-950" />
            行动中
          </span>
        )}

        <div className="flex items-center gap-2.5">
          <div className="relative shrink-0">
            <img
              src={resolveAvatar(seat.playerId)}
              alt={seat.name}
              className={`h-12 w-12 rounded-2xl border-2 object-cover shadow ${cMeta.ring}`}
            />
            <span
              className="absolute -bottom-1 -right-1 h-4 w-4 rounded-full border-2 border-white shadow"
              style={{ backgroundColor: cMeta.fill }}
            />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1">
              <span className="truncate text-sm font-black text-amber-50">{seat.name}</span>
              <span className="inline-flex items-center gap-1 rounded-lg bg-amber-400/20 px-2 py-0.5 text-sm font-black text-amber-200 ring-1 ring-amber-300/45">
                <Crown className="h-3.5 w-3.5 text-amber-300" />
                {seat.publicVictoryPoints}
              </span>
            </div>

            {/* Graphic compact stat icons */}
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs font-black text-sky-100/90">
              <span className="rounded bg-black/45 px-1.5 py-0.5">🃏 ×{seat.resourceCount}</span>
              <span className="rounded bg-black/45 px-1.5 py-0.5">📜 ×{seat.devCardCount}</span>
              <span className="rounded bg-black/45 px-1.5 py-0.5">🛣️ {seat.longestRoadLength}</span>
              <span className="rounded bg-black/45 px-1.5 py-0.5">⚔️ {seat.playedKnights}</span>
              {view.enabledDlcs.includes('welfare') && (
                <span className="rounded bg-amber-500/25 px-1.5 py-0.5 text-amber-200">
                  🪙 {seat.welfareCoins}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Special Trophy Badges */}
        {(seat.hasLongestRoad || seat.hasLargestArmy || seat.hasHarbormaster) && (
          <div className="mt-2 flex flex-wrap gap-1">
            {seat.hasLongestRoad && (
              <span className="rounded-full bg-emerald-500/25 px-2 py-0.5 text-[11px] font-black text-emerald-200 ring-1 ring-emerald-300/50">
                🛣️ 最长道路 +2
              </span>
            )}
            {seat.hasLargestArmy && (
              <span className="rounded-full bg-rose-500/25 px-2 py-0.5 text-[11px] font-black text-rose-200 ring-1 ring-rose-300/50">
                ⚔️ 最大骑士军 +2
              </span>
            )}
            {seat.hasHarbormaster && (
              <span className="rounded-full bg-sky-500/25 px-2 py-0.5 text-[11px] font-black text-sky-200 ring-1 ring-sky-300/50">
                ⚓ 港口霸主 +2
              </span>
            )}
          </div>
        )}
      </div>
    );
  };

  const phasePrompt = useMemo(() => {
    if (view.phase === 'SETUP_SETTLEMENT') {
      return isMyTurn ? `请点击岛上发光圆点，放置你的第 ${view.setupRound} 座免费村庄` : view.lastActionNote;
    }
    if (view.phase === 'SETUP_ROAD') {
      return isMyTurn ? '请点击村庄旁发光路段，修建免费初始道路' : view.lastActionNote;
    }
    if (view.phase === 'MOVE_ROBBER') {
      return isMyTurn ? '请点击任意发光资源地块，放置强盗！' : view.lastActionNote;
    }
    if (view.phase === 'ROAD_BUILDING') {
      return isMyTurn ? `道路建设生效！请点击发光路段免费修路（剩余 ${view.freeRoadsRemaining} 条）` : view.lastActionNote;
    }
    if (buildMode !== 'none') {
      return buildMode === 'road'
        ? '修路模式：请点击岛上发光路段修建道路（再次点击按钮取消）'
        : buildMode === 'settlement'
          ? '建村模式：请点击岛上发光路口建造村庄'
          : '升城模式：请点击你已有的发光村庄升级为城市';
    }
    return view.lastActionNote;
  }, [view.phase, view.setupRound, view.freeRoadsRemaining, view.lastActionNote, isMyTurn, buildMode]);

  const diceSum = view.lastDice ? view.lastDice[0] + view.lastDice[1] : null;
  const mustDiscard = !isSpectator && view.phase === 'DISCARD_SEVEN' && (actions?.mustDiscardCount ?? 0) > 0;
  const discardTotalSelected = totalResources(discardBundle);

  return (
    <div
      className="relative flex min-h-screen w-full flex-col justify-between overflow-hidden px-3 pb-14 pt-3 sm:px-5"
      style={{
        backgroundImage: 'url(/assets/catan/table_bg.jpg)',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
    >
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/25 via-transparent to-black/45" />

      {/* TOP COMPACT STATUS TICKER */}
      <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-wrap items-center justify-center gap-2">
        <div className="inline-flex items-center gap-2 rounded-full border border-amber-300/45 bg-[#061822]/85 px-4 py-1 text-sm font-black text-amber-100 shadow-lg backdrop-blur-md">
          <Sparkles className="h-4 w-4 text-amber-300" />
          <span>{phasePrompt}</span>
        </div>

        <span className="rounded-full border border-amber-300/35 bg-black/55 px-3 py-1 text-xs font-black text-amber-200">
          📜 发展卡牌库 ×{view.devDeckCount}
        </span>

        {view.enabledDlcs.map((dlcId) => (
          <span
            key={dlcId}
            className="rounded-full border border-teal-300/40 bg-teal-950/75 px-2.5 py-0.5 text-xs font-black text-teal-200"
          >
            ✦ {CATAN_DLC_BY_ID[dlcId]?.name.split('（')[0] ?? dlcId}
          </span>
        ))}
      </div>

      {/* INCOMING / ACTIVE PLAYER TRADE OFFER BANNER */}
      {view.phase === 'TRADE_OFFER' && view.activeTrade && (
        <div className="relative z-30 mx-auto mt-1.5 flex w-full max-w-3xl flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-amber-300 bg-[#0d2d3b]/95 px-4 py-2 text-sm font-black text-amber-50 shadow-[0_0_24px_rgba(251,191,36,0.5)]">
          <div className="flex flex-wrap items-center gap-2">
            <Handshake className="h-5 w-5 text-amber-300" />
            <span>{playerById[view.activeTrade.proposerId]?.name ?? '玩家'} 报价：</span>
            <span className="rounded-lg bg-emerald-600/35 px-2 py-0.5 text-emerald-200">
              出{' '}
              {CATAN_RESOURCES.filter((r) => view.activeTrade!.give[r] > 0)
                .map((r) => `${CATAN_RESOURCE_LABELS[r]}×${view.activeTrade!.give[r]}`)
                .join(' ')}
            </span>
            <span>⇄</span>
            <span className="rounded-lg bg-amber-500/35 px-2 py-0.5 text-amber-200">
              求{' '}
              {CATAN_RESOURCES.filter((r) => view.activeTrade!.want[r] > 0)
                .map((r) => `${CATAN_RESOURCE_LABELS[r]}×${view.activeTrade!.want[r]}`)
                .join(' ')}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {actions?.canRespondTrade && (
              <>
                <button
                  type="button"
                  disabled={commandPending || !actions.canAcceptTrade}
                  onClick={() => void dispatchCommand({ type: 'RESPOND_TRADE', accept: true })}
                  {...tip('接受交易', '按此比例立即与对方交换资源', '成交', 'catan')}
                  className="rounded-xl border border-emerald-200 bg-emerald-600 px-3 py-1 text-xs font-black text-white hover:bg-emerald-500 disabled:opacity-45"
                >
                  接受成交
                </button>
                <button
                  type="button"
                  disabled={commandPending}
                  onClick={() => void dispatchCommand({ type: 'RESPOND_TRADE', accept: false })}
                  {...tip('婉拒交易', '拒绝这份资源报价', '婉拒', 'catan')}
                  className="rounded-xl border border-rose-300/60 bg-rose-900/80 px-3 py-1 text-xs font-black text-rose-100 hover:bg-rose-800"
                >
                  婉拒
                </button>
              </>
            )}
            {actions?.canCancelTrade && (
              <button
                type="button"
                disabled={commandPending}
                onClick={() => void dispatchCommand({ type: 'CANCEL_TRADE' })}
                {...tip('撤回报价', '取消本次玩家交易并回到建造阶段', '撤回', 'catan')}
                className="rounded-xl border border-amber-300/60 bg-black/60 px-3 py-1 text-xs font-black text-amber-200 hover:bg-black/80"
              >
                撤回报价
              </button>
            )}
          </div>
        </div>
      )}

      {/* MIDDLE 3-COLUMN ARENA: LEFT OPPONENTS | CENTER 19-HEX ISLAND | RIGHT OPPONENT + ACTION DOCK */}
      <div className="relative z-10 flex min-h-0 flex-1 items-center justify-between gap-3 py-1">
        {/* LEFT COLUMN: Opponents 1 & 2 */}
        <div
          data-tour="catan-opponents"
          className="flex w-56 shrink-0 flex-col justify-center gap-3 xl:w-64"
        >
          {leftOpponents.map(renderOpponentCard)}
        </div>

        {/* CENTER INTERACTIVE 19-HEX CATAN ISLAND (Mouse Wheel + Pinch-to-Zoom + Drag Pan) */}
        <div
          ref={boardContainerRef}
          data-tour="catan-board"
          onPointerDown={handleBoardPointerDown}
          onPointerMove={handleBoardPointerMove}
          onPointerUp={handleBoardPointerUp}
          onPointerCancel={handleBoardPointerUp}
          onDoubleClick={() => setMapTransform({ scale: 1, x: 0, y: 0 })}
          className={`relative flex h-full min-h-[380px] flex-1 touch-none items-center justify-center overflow-hidden rounded-3xl ${
            mapTransform.scale > 1.02 ? 'cursor-grab active:cursor-grabbing' : ''
          }`}
        >
          {/* Floating Compact Zoom / Reset Controls */}
          <div className="absolute left-2 top-2 z-20 flex items-center gap-1 rounded-full border border-amber-300/45 bg-[#061822]/85 p-1 shadow-lg backdrop-blur-md">
            <button
              type="button"
              onClick={() => zoomByFactor(0.82)}
              {...tip('缩小地图', '缩小卡坦岛视图（支持鼠标滚轮与双指捏合缩放）', '缩小', 'catan')}
              className="flex h-7 w-7 items-center justify-center rounded-full text-amber-100 transition hover:bg-white/15"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setMapTransform({ scale: 1, x: 0, y: 0 })}
              {...tip('重置地图视角', '一键恢复默认 100% 居中全景视图（也可双击海图复位）', '复位', 'catan')}
              className="inline-flex h-7 items-center gap-1 rounded-full px-2 font-mono text-xs font-black text-amber-200 transition hover:bg-white/15"
            >
              <Maximize2 className="h-3 w-3" />
              {Math.round(mapTransform.scale * 100)}%
            </button>
            <button
              type="button"
              onClick={() => zoomByFactor(1.22)}
              {...tip('放大地图', '放大卡坦岛细节，支持拖拽平移精准点选路口与道路', '放大', 'catan')}
              className="flex h-7 w-7 items-center justify-center rounded-full text-amber-100 transition hover:bg-white/15"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
          </div>

          <svg
            viewBox="-355 -305 710 610"
            style={{
              transform: `translate3d(${mapTransform.x}px, ${mapTransform.y}px, 0) scale(${mapTransform.scale})`,
              transformOrigin: 'center center',
            }}
            className="h-full max-h-[580px] w-full max-w-[700px] select-none drop-shadow-[0_22px_40px_rgba(0,0,0,0.82)] transition-transform duration-75 ease-out will-change-transform"
          >
            <defs>
              <radialGradient id="catan-sea-halo" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.28" />
                <stop offset="68%" stopColor="#0EA5E9" stopOpacity="0.1" />
                <stop offset="100%" stopColor="#0284C7" stopOpacity="0" />
              </radialGradient>
              <filter id="catan-token-shadow" x="-30%" y="-30%" width="160%" height="160%">
                <feDropShadow dx="0" dy="2.5" stdDeviation="2.5" floodColor="#000000" floodOpacity="0.65" />
              </filter>
              {view.hexes.map((hex) => {
                const topo = CATAN_TOPOLOGY.hexById[hex.id];
                return (
                  <clipPath key={`clip-${hex.id}`} id={`catan-hex-clip-${hex.id}`}>
                    <polygon points={hexPolygonPoints(topo.cx, topo.cy, CATAN_TOPOLOGY.hexSize - 1.5)} />
                  </clipPath>
                );
              })}
            </defs>

            {/* Luminous turquoise reef halo + sandy island shelf rim */}
            <circle cx="0" cy="0" r="300" fill="url(#catan-sea-halo)" />
            {view.hexes.map((hex) => {
              const topo = CATAN_TOPOLOGY.hexById[hex.id];
              return (
                <polygon
                  key={`shore-${hex.id}`}
                  points={hexPolygonPoints(topo.cx, topo.cy, CATAN_TOPOLOGY.hexSize + 5.5)}
                  fill="#D6B272"
                  fillOpacity="0.58"
                  stroke="#38BDF8"
                  strokeOpacity="0.32"
                  strokeWidth="2.5"
                />
              );
            })}

            {/* 9 GRAPHIC WOODEN HARBOR PIERS WITH SAIL / RESOURCE EMBLEMS */}
            {view.harbors.map((harbor) => {
              const slot = CATAN_TOPOLOGY.harborSlots[harbor.slotIndex];
              const v1 = CATAN_TOPOLOGY.vertexById[harbor.vertexIds[0]];
              const v2 = CATAN_TOPOLOGY.vertexById[harbor.vertexIds[1]];
              const isGeneric = harbor.type === 'generic';
              const resMeta = harbor.type === 'generic' ? null : CATAN_RESOURCE_META[harbor.type];
              return (
                <g
                  key={harbor.slotIndex}
                  data-tip-title={
                    isGeneric ? '3:1 通用商港' : `2:1 ${resMeta!.name}专属商港`
                  }
                  data-tip-desc={
                    isGeneric
                      ? '在码头连线的任意路口建村后，可用任意 3 张同种资源向银行换 1 张任意资源！'
                      : `在码头连线的任意路口建村后，只需 2 张${resMeta!.name}即可向银行换 1 张任意资源！`
                  }
                  data-tip-theme="catan"
                >
                  {/* Wooden pier beams */}
                  <line
                    x1={slot.px}
                    y1={slot.py}
                    x2={v1.x}
                    y2={v1.y}
                    stroke="#78350F"
                    strokeWidth="6.5"
                    strokeLinecap="round"
                  />
                  <line
                    x1={slot.px}
                    y1={slot.py}
                    x2={v1.x}
                    y2={v1.y}
                    stroke="#F59E0B"
                    strokeWidth="3"
                    strokeDasharray="4 3"
                    strokeLinecap="round"
                  />
                  <line
                    x1={slot.px}
                    y1={slot.py}
                    x2={v2.x}
                    y2={v2.y}
                    stroke="#78350F"
                    strokeWidth="6.5"
                    strokeLinecap="round"
                  />
                  <line
                    x1={slot.px}
                    y1={slot.py}
                    x2={v2.x}
                    y2={v2.y}
                    stroke="#F59E0B"
                    strokeWidth="3"
                    strokeDasharray="4 3"
                    strokeLinecap="round"
                  />
                  {/* Harbor medallion with vector icon + rate */}
                  <g transform={`translate(${slot.px}, ${slot.py})`} filter="url(#catan-token-shadow)">
                    <circle
                      cx="0"
                      cy="0"
                      r="20.5"
                      fill={isGeneric ? '#0C2D48' : resMeta!.darkHex}
                      stroke="#FDE68A"
                      strokeWidth="2.5"
                    />
                    <CatanSvgHarborGlyph type={harbor.type} />
                    <rect
                      x="-13"
                      y="5.5"
                      width="26"
                      height="11.5"
                      rx="5.5"
                      fill="#1C1917"
                      stroke="#FCD34D"
                      strokeWidth="1.2"
                    />
                    <text
                      x="0"
                      y="11.5"
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill="#FEF3C7"
                      fontSize="8.8"
                      fontWeight="900"
                    >
                      {isGeneric ? '3:1' : '2:1'}
                    </text>
                  </g>
                </g>
              );
            })}

            {/* 19 PAINTERLY ILLUSTRATED TERRAIN HEX TILES */}
            {view.hexes.map((hex) => {
              const topo = CATAN_TOPOLOGY.hexById[hex.id];
              const visual = CATAN_TERRAIN_VISUAL[hex.terrain];
              const isRobbed = view.robberHexId === hex.id;
              const isRobberTarget = activeRobberHexes.has(hex.id);
              const isHotRoll = diceSum !== null && hex.numberToken === diceSum && !isRobbed;
              const isRedNum = hex.numberToken === 6 || hex.numberToken === 8;
              const pips = hex.numberToken ? CATAN_DICE_PIPS[hex.numberToken] ?? 0 : 0;
              const tileSize = CATAN_TOPOLOGY.hexSize * 2.08;

              return (
                <g
                  key={hex.id}
                  onClick={() => handleHexClick(hex.id)}
                  className={isRobberTarget ? 'cursor-pointer' : ''}
                  data-tip-title={`${visual.label}${hex.numberToken ? ` · ${hex.numberToken} 点` : ''}`}
                  data-tip-desc={
                    isRobberTarget
                      ? '点击将强盗放置在此地块并顺手抢劫相邻对手！'
                      : isRobbed
                        ? '强盗正驻守在此地块，暂时停止产出资源。'
                        : hex.terrain === 'desert'
                          ? '荒芜沙漠，不产出资源，强盗初始驻地。'
                          : `掷出 ${hex.numberToken} 点时产出${visual.label}资源（村庄 +1 / 城市 +2）。`
                  }
                  data-tip-theme="catan"
                >
                  {/* Full-bleed oil painting clipped cleanly to hex */}
                  <image
                    href={CATAN_TERRAIN_TILE_IMG[hex.terrain]}
                    x={topo.cx - tileSize / 2}
                    y={topo.cy - tileSize / 2}
                    width={tileSize}
                    height={tileSize}
                    preserveAspectRatio="xMidYMid slice"
                    clipPath={`url(#catan-hex-clip-${hex.id})`}
                  />

                  {/* Die-cut hex tile bevel rim + subtle hot-roll glow */}
                  <polygon
                    points={hexPolygonPoints(topo.cx, topo.cy, CATAN_TOPOLOGY.hexSize - 1.5)}
                    fill={
                      isHotRoll
                        ? 'rgba(250,204,21,0.18)'
                        : isRobbed
                          ? 'rgba(15,23,42,0.34)'
                          : 'rgba(0,0,0,0.06)'
                    }
                    stroke={
                      isRobberTarget
                        ? '#F43F5E'
                        : isHotRoll
                          ? '#FDE047'
                          : '#FEF3C7'
                    }
                    strokeWidth={isRobberTarget || isHotRoll ? '4.2' : '2.4'}
                    strokeOpacity={isRobberTarget || isHotRoll ? '1' : '0.82'}
                  />

                  {/* Embossed Ivory-Parchment Number Token Disc */}
                  {hex.numberToken !== null && (
                    <g filter="url(#catan-token-shadow)">
                      <circle
                        cx={topo.cx}
                        cy={topo.cy}
                        r="19.5"
                        fill={isHotRoll ? '#FEF08A' : '#FFFDF5'}
                        stroke={isRedNum ? '#DC2626' : '#B45309'}
                        strokeWidth={isHotRoll ? '3.2' : '2.2'}
                      />
                      <circle
                        cx={topo.cx}
                        cy={topo.cy}
                        r="16.2"
                        fill="none"
                        stroke={isRedNum ? '#FCA5A5' : '#FDE68A'}
                        strokeWidth="1"
                      />
                      <text
                        x={topo.cx}
                        y={topo.cy - 3.5}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fill={isRedNum ? '#DC2626' : '#1E293B'}
                        fontSize={isRedNum ? '18.5' : '16.5'}
                        fontWeight="900"
                      >
                        {hex.numberToken}
                      </text>
                      <text
                        x={topo.cx}
                        y={topo.cy + 10.5}
                        textAnchor="middle"
                        fill={isRedNum ? '#DC2626' : '#475569'}
                        fontSize="9"
                        fontWeight="900"
                        letterSpacing="0.8"
                      >
                        {'•'.repeat(pips)}
                      </text>
                    </g>
                  )}

                  {/* Sculpted Hooded Robber Figurine */}
                  {isRobbed && (
                    <g transform={`translate(${topo.cx + (hex.numberToken ? 24 : 0)}, ${topo.cy - 2})`}>
                      <CatanSvgRobber />
                    </g>
                  )}

                  {/* Pulsing robber target ring */}
                  {isRobberTarget && (
                    <circle
                      cx={topo.cx}
                      cy={topo.cy}
                      r="27"
                      fill="rgba(244,63,94,0.24)"
                      stroke="#FB7185"
                      strokeWidth="2.8"
                      strokeDasharray="6 4"
                    />
                  )}
                </g>
              );
            })}

            {/* 72 EDGES (BEVELED TIMBER ROADS + INTERACTIVE TARGETS) */}
            {CATAN_TOPOLOGY.edges.map((edge) => {
              const ownerId = view.roads[edge.id];
              const isSelectable = activeRoadEdges.has(edge.id);
              if (!ownerId && !isSelectable) return null;

              if (ownerId) {
                const owner = playerById[ownerId];
                const cMeta = CATAN_PLAYER_COLOR_META[owner?.color ?? 'red'];
                return (
                  <g key={edge.id}>
                    {/* Drop shadow */}
                    <line
                      x1={edge.x1}
                      y1={edge.y1 + 2}
                      x2={edge.x2}
                      y2={edge.y2 + 2}
                      stroke="rgba(0,0,0,0.68)"
                      strokeWidth="12"
                      strokeLinecap="round"
                    />
                    {/* Dark casing */}
                    <line
                      x1={edge.x1}
                      y1={edge.y1}
                      x2={edge.x2}
                      y2={edge.y2}
                      stroke={cMeta.stroke}
                      strokeWidth="10"
                      strokeLinecap="round"
                    />
                    {/* Colored timber road body */}
                    <line
                      x1={edge.x1}
                      y1={edge.y1}
                      x2={edge.x2}
                      y2={edge.y2}
                      stroke={cMeta.fill}
                      strokeWidth="6.8"
                      strokeLinecap="round"
                    />
                    {/* Top bevel highlight */}
                    <line
                      x1={edge.x1}
                      y1={edge.y1 - 1}
                      x2={edge.x2}
                      y2={edge.y2 - 1}
                      stroke={cMeta.lightFill}
                      strokeOpacity="0.65"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  </g>
                );
              }

              return (
                <g
                  key={edge.id}
                  onClick={() => handleEdgeClick(edge.id)}
                  className="cursor-pointer"
                  data-tip-title="在此修建道路"
                  data-tip-desc="点击立即在此路段放置一条道路。"
                  data-tip-theme="catan"
                >
                  <line
                    x1={edge.x1}
                    y1={edge.y1}
                    x2={edge.x2}
                    y2={edge.y2}
                    stroke="rgba(251,191,36,0.42)"
                    strokeWidth="16"
                    strokeLinecap="round"
                  />
                  <line
                    x1={edge.x1}
                    y1={edge.y1}
                    x2={edge.x2}
                    y2={edge.y2}
                    stroke="#FDE047"
                    strokeWidth="6"
                    strokeDasharray="6 4"
                    strokeLinecap="round"
                  />
                </g>
              );
            })}

            {/* 54 VERTICES (3D WOODEN SETTLEMENTS & MEDIEVAL CITADELS) */}
            {CATAN_TOPOLOGY.vertices.map((vertex) => {
              const building = view.buildings[vertex.id];
              const isSettleTarget = activeSettlementVertices.has(vertex.id);
              const isCityTarget = activeCityVertices.has(vertex.id);
              if (!building && !isSettleTarget && !isCityTarget) return null;

              if (building) {
                const owner = playerById[building.ownerId];
                const color = owner?.color ?? 'red';
                return (
                  <g
                    key={vertex.id}
                    transform={`translate(${vertex.x}, ${vertex.y})`}
                    onClick={() => handleVertexClick(vertex.id)}
                    className={isCityTarget ? 'cursor-pointer' : ''}
                    data-tip-title={`${owner?.name ?? ''} 的${building.kind === 'city' ? '城市' : '村庄'}`}
                    data-tip-desc={
                      isCityTarget
                        ? '点击消耗 2 小麦 + 3 矿石将此村庄升级为城市（+1 胜利点，产量翻倍）！'
                        : building.kind === 'city'
                          ? '2 胜利点，相邻地块掷中时产出 2 份资源！'
                          : '1 胜利点，相邻地块掷中时产出 1 份资源。'
                    }
                    data-tip-theme="catan"
                  >
                    {isCityTarget && (
                      <circle
                        cx="0"
                        cy="0"
                        r="19"
                        fill="rgba(250,204,21,0.35)"
                        stroke="#FDE047"
                        strokeWidth="2.8"
                      />
                    )}
                    {building.kind === 'settlement' ? (
                      <CatanSvgSettlement color={color} />
                    ) : (
                      <CatanSvgCity color={color} />
                    )}
                  </g>
                );
              }

              return (
                <g
                  key={vertex.id}
                  transform={`translate(${vertex.x}, ${vertex.y})`}
                  onClick={() => handleVertexClick(vertex.id)}
                  className="cursor-pointer"
                  data-tip-title="在此建造村庄"
                  data-tip-desc="点击立即在此路口落子建造一座村庄！"
                  data-tip-theme="catan"
                >
                  <circle
                    cx="0"
                    cy="0"
                    r="13.5"
                    fill="rgba(250,204,21,0.34)"
                    stroke="#FDE047"
                    strokeWidth="2.6"
                  />
                  <circle cx="0" cy="0" r="5.5" fill="#FEF08A" />
                </g>
              );
            })}
          </svg>
        </div>

        {/* RIGHT COLUMN: Opponent 3 (if 4P) + Dice & Build/Trade Command Dock */}
        <div className="flex w-56 shrink-0 flex-col justify-center gap-3 xl:w-64">
          {rightOpponent && renderOpponentCard(rightOpponent)}

          <div
            data-tour="catan-actions"
            className="rounded-2xl border-2 border-amber-300/40 bg-[#071c27]/90 p-3 shadow-xl backdrop-blur-md"
          >
            {/* Dice Display + Primary Turn CTA */}
            <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2.5">
              <div className="flex items-center gap-1.5">
                <CatanDiceFace value={view.lastDice?.[0] ?? 6} size={34} />
                <CatanDiceFace value={view.lastDice?.[1] ?? 2} size={34} />
                {diceSum !== null && (
                  <span
                    className={`ml-1 rounded-lg px-2 py-0.5 text-base font-black ${
                      diceSum === 7
                        ? 'bg-rose-600 text-white'
                        : diceSum === 6 || diceSum === 8
                          ? 'bg-amber-400 text-stone-950'
                          : 'bg-black/55 text-amber-100'
                    }`}
                  >
                    ={diceSum}
                  </span>
                )}
              </div>

              {isMyTurn && view.phase === 'ROLL_OR_DEV' && actions?.canRollDice ? (
                <button
                  type="button"
                  disabled={commandPending}
                  onClick={() => void dispatchCommand({ type: 'ROLL_DICE' })}
                  {...tip('掷出双骰', '掷出 2 颗 6 面骰子决定全岛本轮产出（掷出 7 触发强盗）', '掷骰', 'catan')}
                  className="inline-flex animate-pulse items-center gap-1 rounded-xl border-2 border-amber-200 bg-gradient-to-b from-amber-400 to-amber-600 px-3 py-1.5 text-sm font-black text-stone-950 shadow-lg hover:brightness-110"
                >
                  <Dices className="h-4 w-4" />
                  掷骰
                </button>
              ) : (
                <button
                  type="button"
                  disabled={commandPending || !isMyTurn || !actions?.canEndTurn}
                  onClick={() => {
                    setBuildMode('none');
                    void dispatchCommand({ type: 'END_TURN' });
                  }}
                  {...tip('结束本回合', '完成建造与交易后，将回合交给下一位开拓者', '结束回合', 'catan')}
                  className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-black transition ${
                    isMyTurn && actions?.canEndTurn
                      ? 'border-emerald-300 bg-emerald-600 text-white shadow hover:bg-emerald-500'
                      : 'cursor-not-allowed border-white/15 bg-black/40 text-slate-400'
                  }`}
                >
                  <Check className="h-3.5 w-3.5" />
                  结束回合
                </button>
              )}
            </div>

            {/* Graphic 2x2 Build Grid with Visual Resource Icon Recipes */}
            <div className="mt-2.5 grid grid-cols-2 gap-1.5">
              <button
                type="button"
                disabled={commandPending || !isMyTurn || (actions?.validBuildRoadEdges.length ?? 0) === 0}
                onClick={() => setBuildMode((m) => (m === 'road' ? 'none' : 'road'))}
                {...tip('修建道路', '消耗 1 木材 + 1 砖块，在岛上修建一条相连道路（满 5 条可争最长道路 +2 分）', '木+砖', 'catan')}
                className={`flex flex-col items-center gap-1 rounded-xl border px-2 py-1.5 text-xs font-black transition ${
                  buildMode === 'road'
                    ? 'border-amber-200 bg-amber-400 text-stone-950 shadow'
                    : (actions?.validBuildRoadEdges.length ?? 0) > 0 && isMyTurn
                      ? 'border-emerald-400/60 bg-emerald-900/55 text-emerald-100 hover:bg-emerald-800/70'
                      : 'cursor-not-allowed border-white/10 bg-black/35 text-slate-400'
                }`}
              >
                <span className="flex items-center gap-1">
                  <Route className="h-3.5 w-3.5" /> 修路
                </span>
                <span className="flex items-center gap-1">
                  <CatanResourceIcon resource="wood" size={14} />
                  <CatanResourceIcon resource="brick" size={14} />
                </span>
              </button>

              <button
                type="button"
                disabled={commandPending || !isMyTurn || (actions?.validBuildSettlementVertices.length ?? 0) === 0}
                onClick={() => setBuildMode((m) => (m === 'settlement' ? 'none' : 'settlement'))}
                {...tip('建造村庄', '消耗 1 木 + 1 砖 + 1 羊 + 1 麦，在道路相连的空路口建村（+1 胜利点）', '木砖羊麦', 'catan')}
                className={`flex flex-col items-center gap-1 rounded-xl border px-2 py-1.5 text-xs font-black transition ${
                  buildMode === 'settlement'
                    ? 'border-amber-200 bg-amber-400 text-stone-950 shadow'
                    : (actions?.validBuildSettlementVertices.length ?? 0) > 0 && isMyTurn
                      ? 'border-emerald-400/60 bg-emerald-900/55 text-emerald-100 hover:bg-emerald-800/70'
                      : 'cursor-not-allowed border-white/10 bg-black/35 text-slate-400'
                }`}
              >
                <span className="flex items-center gap-1">
                  <Home className="h-3.5 w-3.5" /> 建村
                </span>
                <span className="flex items-center gap-0.5">
                  <CatanResourceIcon resource="wood" size={14} />
                  <CatanResourceIcon resource="brick" size={14} />
                  <CatanResourceIcon resource="sheep" size={14} />
                  <CatanResourceIcon resource="wheat" size={14} />
                </span>
              </button>

              <button
                type="button"
                disabled={commandPending || !isMyTurn || (actions?.validUpgradeCityVertices.length ?? 0) === 0}
                onClick={() => setBuildMode((m) => (m === 'city' ? 'none' : 'city'))}
                {...tip('升级城市', '消耗 2 小麦 + 3 矿石，将已有村庄升级为城市（+1 胜利点，产量翻倍）', '2麦 3矿', 'catan')}
                className={`flex flex-col items-center gap-1 rounded-xl border px-2 py-1.5 text-xs font-black transition ${
                  buildMode === 'city'
                    ? 'border-amber-200 bg-amber-400 text-stone-950 shadow'
                    : (actions?.validUpgradeCityVertices.length ?? 0) > 0 && isMyTurn
                      ? 'border-amber-300/70 bg-amber-900/55 text-amber-100 hover:bg-amber-800/70'
                      : 'cursor-not-allowed border-white/10 bg-black/35 text-slate-400'
                }`}
              >
                <span className="flex items-center gap-1">
                  <Castle className="h-3.5 w-3.5" /> 升城
                </span>
                <span className="flex items-center gap-1 text-[10px]">
                  <span className="inline-flex items-center">
                    <CatanResourceIcon resource="wheat" size={14} />×2
                  </span>
                  <span className="inline-flex items-center">
                    <CatanResourceIcon resource="ore" size={14} />×3
                  </span>
                </span>
              </button>

              <button
                type="button"
                disabled={commandPending || !isMyTurn || !actions?.canBuyDevCard}
                onClick={() => {
                  setBuildMode('none');
                  void dispatchCommand({ type: 'BUY_DEV_CARD' });
                }}
                {...tip('购买发展卡', '消耗 1 羊毛 + 1 小麦 + 1 矿石抽取 1 张发展卡（骑士 / +1 胜利点 / 免费 2 路 / 丰收 / 垄断）', '羊麦矿', 'catan')}
                className={`flex flex-col items-center gap-1 rounded-xl border px-2 py-1.5 text-xs font-black transition ${
                  isMyTurn && actions?.canBuyDevCard
                    ? 'border-purple-300/70 bg-purple-900/55 text-purple-100 hover:bg-purple-800/75'
                    : 'cursor-not-allowed border-white/10 bg-black/35 text-slate-400'
                }`}
              >
                <span className="flex items-center gap-1">
                  <Hammer className="h-3.5 w-3.5" /> 发展卡
                </span>
                <span className="flex items-center gap-0.5">
                  <CatanResourceIcon resource="sheep" size={14} />
                  <CatanResourceIcon resource="wheat" size={14} />
                  <CatanResourceIcon resource="ore" size={14} />
                </span>
              </button>
            </div>

            {/* Trade & Welfare Row */}
            <div className="mt-2 flex gap-1.5">
              <button
                type="button"
                disabled={commandPending || !isMyTurn || (actions?.canTradeBankGive.length ?? 0) === 0}
                onClick={openBankTrade}
                {...tip('海港与银行贸易', '按 4:1（或你占领的 3:1 / 2:1 港口优惠率）向银行兑换任意所需资源', '贸易', 'catan')}
                className={`flex flex-1 items-center justify-center gap-1 rounded-xl border py-1.5 text-xs font-black transition ${
                  isMyTurn && (actions?.canTradeBankGive.length ?? 0) > 0
                    ? 'border-sky-300/70 bg-sky-900/60 text-sky-100 hover:bg-sky-800/75'
                    : 'cursor-not-allowed border-white/10 bg-black/35 text-slate-400'
                }`}
              >
                <Anchor className="h-3.5 w-3.5" />
                港口换
              </button>

              <button
                type="button"
                disabled={commandPending || !isMyTurn || !actions?.canProposeTrade}
                onClick={openPlayerTrade}
                {...tip('向全桌发起交易', '提出自定义资源交换方案，同桌好友或 AI 娘可选择接受或婉拒', '互换', 'catan')}
                className={`flex flex-1 items-center justify-center gap-1 rounded-xl border py-1.5 text-xs font-black transition ${
                  isMyTurn && actions?.canProposeTrade
                    ? 'border-amber-300/70 bg-teal-900/65 text-amber-100 hover:bg-teal-800/80'
                    : 'cursor-not-allowed border-white/10 bg-black/35 text-slate-400'
                }`}
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
                找人换
              </button>
            </div>

            {view.enabledDlcs.includes('welfare') && (
              <button
                type="button"
                disabled={commandPending || !isMyTurn || !actions?.canSpendWelfare}
                onClick={() => setWelfareModalOpen(true)}
                {...tip('卡坦福利兑换', '每消耗 2 枚保底福利金币，可立刻任选 1 张任意资源加入手牌！', `🪙 ${mySeat?.welfareCoins ?? 0}`, 'catan')}
                className={`mt-1.5 flex w-full items-center justify-center gap-1.5 rounded-xl border py-1.5 text-xs font-black transition ${
                  isMyTurn && actions?.canSpendWelfare
                    ? 'border-amber-200 bg-amber-500/35 text-amber-100 hover:bg-amber-500/50'
                    : 'cursor-not-allowed border-white/10 bg-black/35 text-slate-400'
                }`}
              >
                <Coins className="h-3.5 w-3.5 text-amber-300" />
                福利金币兑换（持有 {mySeat?.welfareCoins ?? 0} / 需2）
              </button>
            )}
          </div>
        </div>
      </div>

      {/* BOTTOM PERSONAL MAT (max-w-[700px] centered + pb-12 -> guaranteed 0px overlap with bottom-right shell buttons!) */}
      {mySeat && (
        <div
          data-tour="catan-my-mat"
          className={`relative z-10 mx-auto w-full max-w-[700px] rounded-3xl border-2 px-4 py-2.5 backdrop-blur-md transition-all ${
            isMyExpected && view.phase !== 'FINISHED'
              ? 'turn-spotlight-gold border-amber-300 bg-[#0b2a38]/94'
              : 'border-amber-300/30 bg-[#061822]/90 shadow-[0_14px_36px_rgba(0,0,0,0.8)]'
          }`}
        >
          {isMyExpected && view.phase !== 'FINISHED' && (
            <span className="absolute -top-3.5 left-5 z-20 inline-flex items-center gap-1 rounded-full border border-amber-200 bg-gradient-to-r from-amber-400 to-yellow-300 px-3 py-0.5 text-xs font-black text-stone-950 shadow">
              <Zap className="h-3.5 w-3.5 fill-stone-950" />
              轮到你行动
            </span>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* My Identity + VP + Trophies */}
            <div className="flex items-center gap-2.5">
              <div className="relative">
                <img
                  src={resolveAvatar(mySeat.playerId)}
                  alt={mySeat.name}
                  className={`h-11 w-11 rounded-2xl border-2 object-cover ${CATAN_PLAYER_COLOR_META[mySeat.color].ring}`}
                />
                <span
                  className="absolute -bottom-1 -right-1 h-4 w-4 rounded-full border-2 border-white shadow"
                  style={{ backgroundColor: CATAN_PLAYER_COLOR_META[mySeat.color].fill }}
                />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-base font-black text-amber-50">
                    {mySeat.name}
                    {!isSpectator ? '（你）' : '（观战）'}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-lg bg-amber-400/25 px-2 py-0.5 text-sm font-black text-amber-200 ring-1 ring-amber-300/50">
                    <Crown className="h-3.5 w-3.5 text-amber-300" />
                    {mySeat.totalVictoryPoints ?? mySeat.publicVictoryPoints} / 10 分
                  </span>
                </div>
                <div className="mt-0.5 flex items-center gap-2 text-xs font-bold text-sky-100/80">
                  <span>🛣️ 最长 {mySeat.longestRoadLength}</span>
                  <span>⚔️ 骑士 {mySeat.playedKnights}</span>
                  {mySeat.hasLongestRoad && <span className="text-emerald-300">✦最长路+2</span>}
                  {mySeat.hasLargestArmy && <span className="text-rose-300">✦骑士军+2</span>}
                  {mySeat.hasHarbormaster && <span className="text-sky-300">✦港霸+2</span>}
                </div>
              </div>
            </div>

            {/* 5 Tactile Resource Cards */}
            {!isSpectator && (
              <div className="flex items-center gap-1.5">
                {CATAN_RESOURCES.map((res) => {
                  const meta = CATAN_RESOURCE_META[res];
                  const count = myResources[res];
                  const rate = actions?.bankTradeRates[res] ?? 4;
                  return (
                    <div
                      key={res}
                      data-tip-title={`${meta.name} ×${count}`}
                      data-tip-desc={`当前持有 ${count} 张${meta.name}（港口/银行兑换率 ${rate}:1）。`}
                      data-tip-theme="catan"
                      className={`flex w-13 flex-col items-center rounded-xl border bg-gradient-to-b py-1 shadow ${meta.bg} ${meta.border} ${
                        count === 0 ? 'opacity-50' : ''
                      }`}
                    >
                      <CatanResourceIcon resource={res} size={20} />
                      <span className="text-sm font-black leading-tight text-white">×{count}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Held Development Cards Strip */}
          {!isSpectator && myDevCards.length > 0 && (
            <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-white/10 pt-2">
              <span className="text-xs font-black text-amber-200/80">持有发展卡：</span>
              {myDevCards.map((card) => {
                const meta = CATAN_DEV_CARD_META[card.kind];
                const playable = actions?.playableDevCardIds.includes(card.id) ?? false;
                return (
                  <button
                    key={card.id}
                    type="button"
                    disabled={commandPending || !playable}
                    onClick={() => handlePlayDevCardClick(card)}
                    {...tip(
                      meta.title,
                      playable ? `${meta.desc}（点击立即打出）` : `${meta.desc}（本回合刚购得或暂不可打出）`,
                      playable ? '可打出' : meta.short,
                      'catan',
                    )}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-black transition ${meta.colorClass} ${
                      playable
                        ? 'cursor-pointer ring-2 ring-amber-300 hover:brightness-115'
                        : 'cursor-default opacity-75'
                    }`}
                  >
                    {card.kind === 'knight' ? (
                      <Swords className="h-3.5 w-3.5" />
                    ) : card.kind === 'victory_point' ? (
                      <Crown className="h-3.5 w-3.5" />
                    ) : (
                      <Shield className="h-3.5 w-3.5" />
                    )}
                    {meta.title}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ==================== MODAL 1: DISCARD ON 7 ==================== */}
      <AnimatePresence>
        {mustDiscard && actions && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              className="w-full max-w-md rounded-3xl border-2 border-rose-400/80 bg-[#0b1f2b] p-6 text-center shadow-2xl"
            >
              <div className="flex items-center justify-center gap-2 text-xl font-black text-rose-300">
                <Skull className="h-6 w-6" /> 掷出 7 点！手牌超限须弃置
              </div>
              <p className="mt-1 text-xs text-amber-100/85">
                请恰好选择 <strong>{actions.mustDiscardCount}</strong> 张资源弃置（已选 {discardTotalSelected} / {actions.mustDiscardCount}）
              </p>

              <div className="mt-4 space-y-2">
                {CATAN_RESOURCES.map((res) => {
                  const have = myResources[res];
                  const sel = discardBundle[res];
                  const meta = CATAN_RESOURCE_META[res];
                  return (
                    <div
                      key={res}
                      className="flex items-center justify-between rounded-xl border border-white/15 bg-black/40 px-3 py-2"
                    >
                      <div className="flex items-center gap-2">
                        <CatanResourceIcon resource={res} size={22} />
                        <span className="text-sm font-black text-amber-50">
                          {meta.name}（持有 {have}）
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={sel <= 0}
                          onClick={() => setDiscardBundle((b) => ({ ...b, [res]: Math.max(0, b[res] - 1) }))}
                          {...tip('减少弃置', `减少 1 张${meta.name}弃置量`, undefined, 'catan')}
                          className="h-7 w-7 rounded-lg bg-white/10 font-black text-white disabled:opacity-30"
                        >
                          -
                        </button>
                        <span className="w-5 font-mono text-sm font-black text-amber-200">{sel}</span>
                        <button
                          type="button"
                          disabled={sel >= have || discardTotalSelected >= actions.mustDiscardCount}
                          onClick={() => setDiscardBundle((b) => ({ ...b, [res]: Math.min(have, b[res] + 1) }))}
                          {...tip('增加弃置', `增加 1 张${meta.name}弃置量`, undefined, 'catan')}
                          className="h-7 w-7 rounded-lg bg-rose-600 font-black text-white disabled:opacity-30"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                disabled={commandPending || discardTotalSelected !== actions.mustDiscardCount}
                onClick={() => {
                  const payload = { ...discardBundle };
                  setDiscardBundle(emptyResourceBundle());
                  void dispatchCommand({ type: 'DISCARD_RESOURCES', resources: payload });
                }}
                {...tip('确认弃置', '提交已选弃置资源', '确认', 'catan')}
                className="mt-5 w-full rounded-xl border border-amber-200 bg-rose-600 py-2.5 text-sm font-black text-white shadow-lg hover:bg-rose-500 disabled:opacity-40"
              >
                确认弃置 {actions.mustDiscardCount} 张资源
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ==================== MODAL 2: ROBBER STEAL PICKER ==================== */}
      <AnimatePresence>
        {robberStealHexId && actions && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              className="w-full max-w-sm rounded-3xl border-2 border-rose-400/75 bg-[#0b1f2b] p-6 text-center shadow-2xl"
            >
              <h3 className="text-lg font-black text-amber-100">选择要抢劫 1 张手牌的对手</h3>
              <div className="mt-4 space-y-2">
                {(actions.robberStealTargetsByHex[robberStealHexId] ?? []).map((pid) => {
                  const target = playerById[pid];
                  return (
                    <button
                      key={pid}
                      type="button"
                      disabled={commandPending}
                      onClick={() => {
                        const hId = robberStealHexId;
                        setRobberStealHexId(null);
                        void dispatchCommand({ type: 'MOVE_ROBBER', hexId: hId, stealTargetId: pid });
                      }}
                      {...tip(`抢劫 ${target?.name ?? pid}`, '随机从该对手手牌中抢走 1 张资源', '抢劫', 'catan')}
                      className="flex w-full items-center gap-3 rounded-2xl border border-amber-300/45 bg-black/45 p-3 text-left hover:bg-rose-950/60"
                    >
                      <img src={resolveAvatar(pid)} alt={target?.name} className="h-10 w-10 rounded-xl object-cover" />
                      <div className="flex-1 text-sm font-black text-amber-50">{target?.name}</div>
                      <span className="text-xs font-bold text-amber-200">🃏 ×{target?.resourceCount ?? 0}</span>
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => setRobberStealHexId(null)}
                {...tip('取消选择', '重新选择要放置强盗的地块', undefined, 'catan')}
                className="mt-4 rounded-xl border border-white/20 px-4 py-1.5 text-xs font-black text-amber-200"
              >
                取消
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ==================== MODAL 3: BANK / HARBOR TRADE ==================== */}
      <AnimatePresence>
        {bankModalOpen && actions && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              className="w-full max-w-md rounded-3xl border-2 border-amber-300/70 bg-[#0b2330] p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-lg font-black text-amber-100">
                  <Anchor className="h-5 w-5 text-sky-300" /> 海港与银行贸易
                </h3>
                <button
                  type="button"
                  onClick={() => setBankModalOpen(false)}
                  {...tip('关闭贸易窗口', '返回卡坦岛牌桌', undefined, 'catan')}
                  className="rounded-lg p-1 text-amber-200 hover:bg-white/10"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="mt-4">
                <div className="text-xs font-black text-amber-200/80">1. 选择支付资源（按你的港口最优比率）：</div>
                <div className="mt-2 grid grid-cols-5 gap-1.5">
                  {CATAN_RESOURCES.map((r) => {
                    const rate = actions.bankTradeRates[r];
                    const canPay = myResources[r] >= rate;
                    const active = bankGive === r;
                    return (
                      <button
                        key={r}
                        type="button"
                        disabled={!canPay}
                        onClick={() => {
                          setBankGive(r);
                          if (bankReceive === r) {
                            setBankReceive(CATAN_RESOURCES.find((x) => x !== r) ?? 'wood');
                          }
                        }}
                        {...tip(`支付 ${rate} ${CATAN_RESOURCE_LABELS[r]}`, `当前持有 ${myResources[r]} 张`, `${rate}:1`, 'catan')}
                        className={`flex flex-col items-center rounded-xl border p-2 text-xs font-black transition ${
                          active
                            ? 'border-amber-300 bg-amber-400/25 ring-2 ring-amber-300'
                            : canPay
                              ? 'border-white/20 bg-black/40 text-amber-50 hover:bg-white/10'
                              : 'cursor-not-allowed border-white/10 bg-black/25 opacity-35'
                        }`}
                      >
                        <CatanResourceIcon resource={r} size={22} />
                        <span className="mt-1 text-amber-200">{rate}:1</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-4">
                <div className="text-xs font-black text-amber-200/80">2. 选择换入 1 张资源：</div>
                <div className="mt-2 grid grid-cols-5 gap-1.5">
                  {CATAN_RESOURCES.map((r) => {
                    const disabled = r === bankGive;
                    const active = bankReceive === r;
                    return (
                      <button
                        key={r}
                        type="button"
                        disabled={disabled}
                        onClick={() => setBankReceive(r)}
                        {...tip(`换入 1 ${CATAN_RESOURCE_LABELS[r]}`, '从银行换取 1 张该资源', '+1', 'catan')}
                        className={`flex flex-col items-center rounded-xl border p-2 text-xs font-black transition ${
                          active
                            ? 'border-emerald-300 bg-emerald-500/30 ring-2 ring-emerald-300'
                            : disabled
                              ? 'cursor-not-allowed border-white/10 bg-black/20 opacity-30'
                              : 'border-white/20 bg-black/40 text-amber-50 hover:bg-white/10'
                        }`}
                      >
                        <CatanResourceIcon resource={r} size={22} />
                        <span className="mt-1">{CATAN_RESOURCE_META[r].short}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                disabled={commandPending || bankGive === bankReceive || myResources[bankGive] < actions.bankTradeRates[bankGive]}
                onClick={() => {
                  setBankModalOpen(false);
                  void dispatchCommand({ type: 'TRADE_BANK', give: bankGive, receive: bankReceive });
                }}
                {...tip('确认银行兑换', '立即完成港口/银行资源兑换', '成交', 'catan')}
                className="mt-5 w-full rounded-xl border border-amber-200 bg-teal-600 py-2.5 text-sm font-black text-white shadow-lg hover:bg-teal-500 disabled:opacity-40"
              >
                支付 {actions.bankTradeRates[bankGive]} {CATAN_RESOURCE_LABELS[bankGive]} ⇄ 换 1 {CATAN_RESOURCE_LABELS[bankReceive]}
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ==================== MODAL 4: PLAYER-TO-PLAYER TRADE ==================== */}
      <AnimatePresence>
        {tradeModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              className="w-full max-w-lg rounded-3xl border-2 border-amber-300/70 bg-[#0b2330] p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-lg font-black text-amber-100">
                  <Handshake className="h-5 w-5 text-amber-300" /> 向全桌发起资源交换
                </h3>
                <button
                  type="button"
                  onClick={() => setTradeModalOpen(false)}
                  {...tip('关闭交易窗', '取消报价返回牌桌', undefined, 'catan')}
                  className="rounded-lg p-1 text-amber-200 hover:bg-white/10"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-4">
                <div>
                  <div className="text-xs font-black text-emerald-300">我拿出（Give）：</div>
                  <div className="mt-2 space-y-1.5">
                    {CATAN_RESOURCES.map((r) => (
                      <div key={r} className="flex items-center justify-between rounded-xl bg-black/40 px-2.5 py-1.5">
                        <span className="flex items-center gap-1.5 text-xs font-black text-amber-50">
                          <CatanResourceIcon resource={r} size={18} />
                          {CATAN_RESOURCE_META[r].short} ({myResources[r]})
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={tradeGive[r] <= 0}
                            onClick={() => setTradeGive((g) => ({ ...g, [r]: Math.max(0, g[r] - 1) }))}
                            {...tip('减少拿出', '减少 1 张', undefined, 'catan')}
                            className="h-6 w-6 rounded bg-white/10 text-xs font-black text-white disabled:opacity-30"
                          >
                            -
                          </button>
                          <span className="w-4 text-center text-xs font-black text-emerald-300">{tradeGive[r]}</span>
                          <button
                            type="button"
                            disabled={tradeGive[r] >= myResources[r]}
                            onClick={() => setTradeGive((g) => ({ ...g, [r]: Math.min(myResources[r], g[r] + 1) }))}
                            {...tip('增加拿出', '增加 1 张', undefined, 'catan')}
                            className="h-6 w-6 rounded bg-emerald-600 text-xs font-black text-white disabled:opacity-30"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-black text-amber-300">我想要（Want）：</div>
                  <div className="mt-2 space-y-1.5">
                    {CATAN_RESOURCES.map((r) => (
                      <div key={r} className="flex items-center justify-between rounded-xl bg-black/40 px-2.5 py-1.5">
                        <span className="flex items-center gap-1.5 text-xs font-black text-amber-50">
                          <CatanResourceIcon resource={r} size={18} />
                          {CATAN_RESOURCE_META[r].short}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={tradeWant[r] <= 0}
                            onClick={() => setTradeWant((w) => ({ ...w, [r]: Math.max(0, w[r] - 1) }))}
                            {...tip('减少想要', '减少 1 张', undefined, 'catan')}
                            className="h-6 w-6 rounded bg-white/10 text-xs font-black text-white disabled:opacity-30"
                          >
                            -
                          </button>
                          <span className="w-4 text-center text-xs font-black text-amber-300">{tradeWant[r]}</span>
                          <button
                            type="button"
                            disabled={tradeWant[r] >= 6}
                            onClick={() => setTradeWant((w) => ({ ...w, [r]: w[r] + 1 }))}
                            {...tip('增加想要', '增加 1 张', undefined, 'catan')}
                            className="h-6 w-6 rounded bg-amber-500 text-xs font-black text-stone-950 disabled:opacity-30"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={commandPending || totalResources(tradeGive) === 0 || totalResources(tradeWant) === 0}
                onClick={() => {
                  setTradeModalOpen(false);
                  void dispatchCommand({ type: 'PROPOSE_TRADE', give: tradeGive, want: tradeWant });
                }}
                {...tip('发出交易报价', '向全桌玩家和 AI 娘展示此交易报价', '报价', 'catan')}
                className="mt-5 w-full rounded-xl border border-amber-200 bg-amber-500 py-2.5 text-sm font-black text-stone-950 shadow-lg hover:bg-amber-400 disabled:opacity-40"
              >
                向全桌发布交易报价
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ==================== MODAL 5: WELFARE EXCHANGE ==================== */}
      <AnimatePresence>
        {welfareModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              className="w-full max-w-sm rounded-3xl border-2 border-amber-300/75 bg-[#0b2330] p-6 text-center shadow-2xl"
            >
              <h3 className="flex items-center justify-center gap-2 text-lg font-black text-amber-200">
                <Coins className="h-5 w-5 text-amber-300" /> 消耗 2 福利金币换 1 资源
              </h3>
              <div className="mt-4 grid grid-cols-5 gap-2">
                {CATAN_RESOURCES.map((r) => (
                  <button
                    key={r}
                    type="button"
                    disabled={commandPending}
                    onClick={() => {
                      setWelfareModalOpen(false);
                      void dispatchCommand({ type: 'SPEND_WELFARE', resource: r });
                    }}
                    {...tip(`兑换 1 ${CATAN_RESOURCE_LABELS[r]}`, '消耗 2 枚福利金币立刻获得', '+1', 'catan')}
                    className="flex flex-col items-center rounded-xl border border-amber-300/50 bg-black/45 p-2 text-xs font-black text-amber-50 hover:bg-amber-500/25"
                  >
                    <CatanResourceIcon resource={r} size={24} />
                    <span className="mt-1">{CATAN_RESOURCE_META[r].short}</span>
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setWelfareModalOpen(false)}
                {...tip('取消兑换', '关闭福利兑换窗口', undefined, 'catan')}
                className="mt-4 rounded-xl border border-white/20 px-4 py-1.5 text-xs font-black text-amber-200"
              >
                取消
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ==================== MODAL 6: DEV CARD RESOURCE PICKER ==================== */}
      <AnimatePresence>
        {devModalCard && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              className="w-full max-w-md rounded-3xl border-2 border-purple-300/75 bg-[#0b2330] p-6 text-center shadow-2xl"
            >
              <h3 className="text-lg font-black text-amber-100">
                打出【{CATAN_DEV_CARD_META[devModalCard.kind].title}】
              </h3>
              <p className="mt-1 text-xs text-amber-100/80">
                {CATAN_DEV_CARD_META[devModalCard.kind].desc}
              </p>

              <div className="mt-4">
                <div className="text-xs font-black text-amber-200">
                  {devModalCard.kind === 'monopoly' ? '选择要全岛垄断的资源：' : '第 1 份资源：'}
                </div>
                <div className="mt-2 grid grid-cols-5 gap-1.5">
                  {CATAN_RESOURCES.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setDevRes1(r)}
                      {...tip(`选择 ${CATAN_RESOURCE_LABELS[r]}`, '点击选中此资源', undefined, 'catan')}
                      className={`flex flex-col items-center rounded-xl border p-2 text-xs font-black ${
                        devRes1 === r ? 'border-amber-300 bg-amber-400/30 ring-2 ring-amber-300' : 'border-white/20 bg-black/40 text-amber-50'
                      }`}
                    >
                      <CatanResourceIcon resource={r} size={22} />
                      <span className="mt-1">{CATAN_RESOURCE_META[r].short}</span>
                    </button>
                  ))}
                </div>
              </div>

              {devModalCard.kind === 'year_of_plenty' && (
                <div className="mt-4">
                  <div className="text-xs font-black text-amber-200">第 2 份资源：</div>
                  <div className="mt-2 grid grid-cols-5 gap-1.5">
                    {CATAN_RESOURCES.map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setDevRes2(r)}
                        {...tip(`选择第 2 份 ${CATAN_RESOURCE_LABELS[r]}`, '点击选中此资源', undefined, 'catan')}
                        className={`flex flex-col items-center rounded-xl border p-2 text-xs font-black ${
                          devRes2 === r ? 'border-emerald-300 bg-emerald-400/30 ring-2 ring-emerald-300' : 'border-white/20 bg-black/40 text-amber-50'
                        }`}
                      >
                        <CatanResourceIcon resource={r} size={22} />
                        <span className="mt-1">{CATAN_RESOURCE_META[r].short}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-5 flex gap-2">
                <button
                  type="button"
                  onClick={() => setDevModalCard(null)}
                  {...tip('取消打出', '暂不使用这张发展卡', undefined, 'catan')}
                  className="flex-1 rounded-xl border border-white/20 py-2 text-xs font-black text-amber-200"
                >
                  取消
                </button>
                <button
                  type="button"
                  disabled={commandPending}
                  onClick={() => {
                    const card = devModalCard;
                    setDevModalCard(null);
                    void dispatchCommand({
                      type: 'PLAY_DEV_CARD',
                      cardId: card.id,
                      targetResource: devRes1,
                      ...(card.kind === 'year_of_plenty' ? { secondResource: devRes2 } : {}),
                    });
                  }}
                  {...tip('确认打出发展卡', '立即发动发展卡效果', '发动', 'catan')}
                  className="flex-1 rounded-xl border border-amber-200 bg-purple-600 py-2 text-sm font-black text-white hover:bg-purple-500"
                >
                  确认发动
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
