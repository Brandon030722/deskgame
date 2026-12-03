import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BookOpen,
  HelpCircle,
  MessageSquare,
  Power,
  RefreshCw,
  RotateCcw,
  Send,
  Sparkles,
  WifiOff,
  X,
} from 'lucide-react';
import {
  resolveUserAvatar,
  type AvalonPlayerView,
  type CatanPlayerView,
  type FengshengPlayerView,
  type LifeboatPlayerView,
  type SplendorPlayerView,
  type UnoPlayerView,
} from '@deskgame/shared';
import {
  closeRoomSocket,
  dispatchGameCommand,
  leaveRoomSocket,
  notifyCeremonyDoneSocket,
  sendRoomChatSocket,
} from '../api/socket';
import { tip } from '../design/GameTooltip';
import { OrnateCornerBrackets } from '../design/TactilePrimitives';
import { AvalonOpeningCeremony } from '../games/avalon/AvalonOpeningCeremony';
import { CatanOpeningCeremony } from '../games/catan/CatanOpeningCeremony';
import { FengshengOpeningCeremony } from '../games/fengsheng/FengshengOpeningCeremony';
import { LifeboatOpeningCeremony } from '../games/lifeboat/LifeboatOpeningCeremony';
import { GAME_CLIENT_REGISTRY } from '../games/registry';
import { SplendorOpeningCeremony } from '../games/splendor/SplendorOpeningCeremony';
import { UnoOpeningCeremony } from '../games/uno/UnoOpeningCeremony';
import { useAuthStore } from '../stores/useAuthStore';
import { useEventQueueStore } from '../stores/useEventQueueStore';
import { useGameViewStore } from '../stores/useGameViewStore';
import { useRoomStore } from '../stores/useRoomStore';
import { GameRulebookModal } from './GameRulebookModal';
import { GameSpotlightTour } from './GameSpotlightTour';
import { MatchResultModal } from './MatchResultModal';

export function GameTableShell({ onBackToShelf }: { onBackToShelf: () => void }) {
  const user = useAuthStore((s) => s.user);
  const currentRoom = useRoomStore((s) => s.currentRoom);
  const reconnecting = useRoomStore((s) => s.reconnecting);
  const chatMessages = useRoomStore((s) => s.chatMessages);
  const view = useGameViewStore((s) => s.view);
  const matchSummary = useGameViewStore((s) => s.matchSummary);
  const commandPending = useGameViewStore((s) => s.commandPending);
  const recentEvents = useEventQueueStore((s) => s.recentEvents);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [chatText, setChatText] = useState('');
  const [ceremonyOpen, setCeremonyOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [rulebookOpen, setRulebookOpen] = useState(false);
  const [closeConfirmOpen, setCloseConfirmOpen] = useState(false);
  const [closingRoom, setClosingRoom] = useState(false);

  const roomIdForCeremony = currentRoom?.roomId;
  const gameIdForTour = currentRoom?.gameId;
  const viewSeq = view?.seq ?? 99;
  const viewPhase = view?.phase ?? 'FINISHED';

  useEffect(() => {
    if (!roomIdForCeremony || viewPhase === 'FINISHED') return;
    const key = `deskgame_ceremony_done_${roomIdForCeremony}`;
    const alreadySeen = window.sessionStorage.getItem(key) === '1';
    if (!alreadySeen && viewSeq <= 6) {
      setCeremonyOpen(true);
    } else if (alreadySeen && viewSeq === 0) {
      void notifyCeremonyDoneSocket(roomIdForCeremony).catch(() => {});
    }
  }, [roomIdForCeremony, viewSeq, viewPhase]);

  useEffect(() => {
    if (!gameIdForTour || ceremonyOpen || viewPhase === 'FINISHED') return;
    const tourKey = `deskgame_ui_tour_seen_${gameIdForTour}`;
    if (window.localStorage.getItem(tourKey) !== '1') {
      const timer = window.setTimeout(() => setTourOpen(true), 220);
      return () => window.clearTimeout(timer);
    }
  }, [gameIdForTour, ceremonyOpen, viewPhase]);

  const handleCompleteCeremony = useCallback(() => {
    if (roomIdForCeremony) {
      window.sessionStorage.setItem(`deskgame_ceremony_done_${roomIdForCeremony}`, '1');
      void notifyCeremonyDoneSocket(roomIdForCeremony).catch(() => {});
    }
    setCeremonyOpen(false);
  }, [roomIdForCeremony]);

  const handleCloseTour = useCallback(
    (markSeen = true) => {
      if (markSeen && gameIdForTour) {
        window.localStorage.setItem(`deskgame_ui_tour_seen_${gameIdForTour}`, '1');
      }
      setTourOpen(false);
    },
    [gameIdForTour],
  );

  const playerAvatars = useMemo(() => {
    const map: Record<string, string> = {};
    if (currentRoom) {
      for (const s of currentRoom.seats) {
        map[s.userId] = resolveUserAvatar(s.avatar, s.userId);
      }
      for (const sp of currentRoom.spectators) {
        map[sp.userId] = resolveUserAvatar(sp.avatar, sp.userId);
      }
    }
    if (user) {
      map[user.id] = resolveUserAvatar(user.avatar, user.id);
    }
    return map;
  }, [currentRoom, user]);

  if (!currentRoom || !view || !user) return null;

  const plugin = GAME_CLIENT_REGISTRY[currentRoom.gameId];
  if (!plugin) return null;

  const StageComponent = plugin.StageComponent;
  const isHost = currentRoom.hostUserId === user.id;
  const isSpectator = !currentRoom.seats.some((s) => s.userId === user.id);
  const isSplendor = currentRoom.gameId === 'splendor';
  const isAvalon = currentRoom.gameId === 'avalon';
  const isUno = currentRoom.gameId === 'uno';
  const isCatan = currentRoom.gameId === 'catan';
  const isFengsheng = currentRoom.gameId === 'fengsheng';
  const theme = isSplendor
    ? 'splendor'
    : isAvalon
      ? 'avalon'
      : isUno
        ? 'uno'
        : isCatan
          ? 'catan'
          : isFengsheng
            ? 'fengsheng'
            : 'lifeboat';

  const handleCloseAndEvict = async (reopen: boolean) => {
    if (!isHost || closingRoom) return;
    setClosingRoom(true);
    try {
      const ack = await closeRoomSocket(currentRoom.roomId, reopen);
      if (!ack.ok && ack.errorMessage) {
        useEventQueueStore.getState().setToast(ack.errorMessage);
      } else {
        setCloseConfirmOpen(false);
      }
    } finally {
      setClosingRoom(false);
    }
  };

  const handleLeaveToShelf = () => {
    void leaveRoomSocket(currentRoom.roomId).catch(() => {});
    useGameViewStore.getState().clearGameView();
    useEventQueueStore.getState().clearEvents();
    useRoomStore.getState().clearRoom();
    onBackToShelf();
  };

  const handleSendChat = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    void sendRoomChatSocket(currentRoom.roomId, trimmed);
    setChatText('');
  };

  return (
    <div className="relative min-h-screen w-full">
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center bg-[#120b07] text-sm font-black text-amber-200">
            正在铺设牌桌画布...
          </div>
        }
      >
        <StageComponent
          view={view}
          myPlayerId={user.id}
          isSpectator={isSpectator}
          commandPending={commandPending}
          playerAvatars={playerAvatars}
          dispatchCommand={(command) =>
            dispatchGameCommand(currentRoom.roomId, view.seq, command)
          }
          recentEvents={recentEvents}
          onBackToShelf={handleLeaveToShelf}
        />
      </Suspense>

      {/* Compact Floating Controls tucked into bottom-right corner: Close + Tour + Ceremony + Chat + Illustrated Rulebook */}
      <div className="fixed bottom-3 right-3 z-40 flex items-center gap-1.5">
        {isHost && (
          <button
            type="button"
            onClick={() => setCloseConfirmOpen(true)}
            {...tip(
              '房主关闭或重开房间',
              '中断当前对局并将房内所有成员全部清出去，支持关闭回桌游工作台或立刻重开新房间！',
              '房主专属',
              theme,
            )}
            className="ticket-notch flex h-11 w-11 items-center justify-center border-2 border-rose-400/80 bg-rose-950/95 text-rose-100 shadow-xl hover:bg-rose-900"
          >
            <Power className="h-5 w-5 text-rose-300" />
          </button>
        )}

        <button
          type="button"
          onClick={() => setTourOpen(true)}
          {...tip(
            '界面功能气泡教程',
            '用聚光灯高亮当前游戏各个界面区域，冒出气泡一步步讲解每个按钮和面板的作用！',
            '新手导览',
            theme,
          )}
          className={`ticket-notch flex h-11 w-11 items-center justify-center border-2 shadow-xl ${
            isSplendor
              ? 'border-amber-400/65 bg-[#24140a]/95 text-amber-200 hover:bg-[#361e0f]'
              : isAvalon
                ? 'border-amber-300/75 bg-[#172554]/95 text-amber-100 hover:bg-[#1e3a8a]'
                : isUno
                  ? 'border-amber-300/80 bg-[#2b0c14]/95 text-amber-100 hover:bg-[#45121f]'
                  : 'border-white/85 bg-[#0a365f]/95 text-sky-100 hover:bg-[#0e4a80]'
          }`}
        >
          <HelpCircle className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={() => setCeremonyOpen(true)}
          {...tip(
            '重看开局发牌与身份仪式',
            '重新播放本局桌游的开局角色抽签与发牌动画。',
            undefined,
            theme,
          )}
          className={`ticket-notch flex h-11 w-11 items-center justify-center border-2 shadow-xl ${
            isSplendor
              ? 'border-amber-400/65 bg-[#24140a]/95 text-amber-200 hover:bg-[#361e0f]'
              : isAvalon
                ? 'border-amber-300/75 bg-[#172554]/95 text-amber-100 hover:bg-[#1e3a8a]'
                : isUno
                  ? 'border-amber-300/80 bg-[#2b0c14]/95 text-amber-100 hover:bg-[#45121f]'
                  : 'border-white/85 bg-[#0a365f]/95 text-sky-100 hover:bg-[#0e4a80]'
          }`}
        >
          <Sparkles className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={() => setDrawerOpen((o) => !o)}
          {...tip(
            '快捷喊话与牌桌日志',
            '展开可发送谈判或推理台词或查看最近行动播报日志。',
            `${chatMessages.length}条`,
            theme,
          )}
          className={`ticket-notch relative flex h-11 w-11 items-center justify-center border-2 shadow-xl ${
            isSplendor
              ? 'border-amber-400/75 bg-[#24140a]/95 text-amber-100 hover:bg-[#361e0f]'
              : isAvalon
                ? 'border-amber-300/80 bg-[#172554]/95 text-amber-100 hover:bg-[#1e3a8a]'
                : 'border-white bg-[#0a365f]/95 text-white hover:bg-[#0e4a80]'
          }`}
        >
          <MessageSquare className="h-5 w-5" />
          {chatMessages.length > 0 && (
            <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-400 px-1 font-mono text-[9px] font-black text-stone-950">
              {chatMessages.length}
            </span>
          )}
        </button>

        <button
          type="button"
          data-tour="table-rulebook-btn"
          onClick={() => setRulebookOpen(true)}
          {...tip(
            '精美图文规则书',
            '翻开本款桌游的精装带图说明书，随时查阅玩法步骤、角色图鉴与 DLC 效果！',
            '规则书',
            theme,
          )}
          className="ticket-notch flex h-11 items-center gap-1.5 border-2 border-amber-200 bg-gradient-to-b from-amber-300 to-amber-500 px-3.5 text-xs font-black text-stone-950 shadow-[0_8px_20px_rgba(245,158,11,0.45)] hover:from-amber-200 hover:to-amber-400"
        >
          <BookOpen className="h-4 w-4" />
          <span>规则书</span>
        </button>
      </div>

      {/* Collapsible Chat & Event Drawer */}
      <AnimatePresence>
        {drawerOpen && (
          <motion.aside
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 24 }}
            className={`fixed bottom-16 right-3 z-40 flex h-88 w-80 flex-col rounded-2xl border-2 p-4 shadow-2xl backdrop-blur-md ${
              isSplendor
                ? 'border-amber-400/65 bg-[#1e1109]/95 text-amber-50'
                : isAvalon
                  ? 'border-amber-300/75 bg-[#0d193d]/95 text-amber-50'
                  : 'border-white/85 bg-[#082c4e]/95 text-white'
            }`}
          >
            <OrnateCornerBrackets
              variant={isSplendor ? 'brass' : isAvalon ? 'avalon' : 'nautical'}
              size={14}
            />

            <div className="flex items-center justify-between border-b border-white/15 pb-2">
              <span className="text-xs font-black">
                {currentRoom.roomCode} · 牌桌通讯与日志
              </span>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                {...tip('收起侧栏', '关闭快捷喊话窗。', undefined, theme)}
                className="rounded-lg p-1 hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="my-2 flex-1 space-y-1.5 overflow-y-auto pr-1 text-xs">
              {recentEvents.slice(-8).map((ev) => (
                <div key={ev.id} className="rounded bg-black/25 px-2 py-1 text-[11px] opacity-80">
                  #{ev.seq} {ev.label}
                </div>
              ))}
              {chatMessages.map((m) => (
                <div key={m.id} className="flex items-start gap-2 rounded bg-white/10 px-2 py-1.5">
                  <img
                    src={resolveUserAvatar(playerAvatars[m.userId], m.userId)}
                    alt={m.nickname}
                    className="mt-0.5 h-5 w-5 shrink-0 rounded-full border border-amber-300/60 object-cover"
                  />
                  <div>
                    <span className="font-black">{m.nickname}：</span>
                    <span>{m.text}</span>
                  </div>
                </div>
              ))}
            </div>

            {plugin.quickPhrases && (
              <div className="mb-2 flex flex-wrap gap-1">
                {plugin.quickPhrases.map((phrase) => (
                  <button
                    key={phrase}
                    type="button"
                    onClick={() => handleSendChat(phrase)}
                    {...tip('快捷喊话', `立即向全桌发送：「${phrase}」`, undefined, theme)}
                    className="ticket-notch border border-white/25 bg-white/10 px-2 py-0.5 text-[10px] font-bold hover:bg-white/20"
                  >
                    {phrase}
                  </button>
                ))}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendChat(chatText);
              }}
              className="flex gap-1.5"
            >
              <input
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder="输入台词..."
                className="flex-1 rounded-lg border border-white/25 bg-black/35 px-2.5 py-1.5 text-xs focus:outline-none"
              />
              <button
                type="submit"
                {...tip('发送发言', '把聊天消息广播给同桌好友。', undefined, theme)}
                className="ticket-notch bg-amber-400 px-2.5 text-stone-950"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Auto-Reconnecting Network Shield Overlay */}
      {reconnecting && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 backdrop-blur-sm">
          <div className="ticket-notch flex flex-col items-center gap-3 border-2 border-amber-400 bg-[#1c1008] px-8 py-6 text-amber-100 shadow-2xl">
            <WifiOff className="h-8 w-8 text-amber-300" />
            <div className="text-sm font-black">与服务器断线，正在自动重连并恢复牌局...</div>
            <RefreshCw className="h-5 w-5 animate-spin text-amber-400" />
          </div>
        </div>
      )}

      {/* Opening Game Intro & Card Dealing Choreography */}
      <AnimatePresence>
        {ceremonyOpen &&
          (isSplendor ? (
            <SplendorOpeningCeremony
              view={view as SplendorPlayerView}
              onComplete={handleCompleteCeremony}
            />
          ) : isAvalon ? (
            <AvalonOpeningCeremony
              view={view as AvalonPlayerView}
              playerAvatars={playerAvatars}
              onComplete={handleCompleteCeremony}
            />
          ) : isUno ? (
            <UnoOpeningCeremony
              view={view as UnoPlayerView}
              onComplete={handleCompleteCeremony}
            />
          ) : isCatan ? (
            <CatanOpeningCeremony
              view={view as CatanPlayerView}
              playerAvatars={playerAvatars}
              onComplete={handleCompleteCeremony}
            />
          ) : isFengsheng ? (
            <FengshengOpeningCeremony
              view={view as FengshengPlayerView}
              myPlayerId={user.id}
              onComplete={handleCompleteCeremony}
            />
          ) : (
            <LifeboatOpeningCeremony
              view={view as LifeboatPlayerView}
              playerAvatars={playerAvatars}
              onComplete={handleCompleteCeremony}
            />
          ))}
      </AnimatePresence>

      {/* Host Close / Reopen Room Confirmation Modal */}
      <AnimatePresence>
        {closeConfirmOpen && isHost && (
          <div className="fixed inset-0 z-[85] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              className={`relative w-full max-w-md rounded-2xl border-2 p-6 shadow-2xl ${
                isSplendor
                  ? 'border-amber-400/75 bg-gradient-to-b from-[#28160b] to-[#130a05] text-amber-50'
                  : isAvalon
                    ? 'border-amber-300/80 bg-gradient-to-b from-[#172554] to-[#081026] text-amber-50'
                    : 'border-white bg-gradient-to-b from-[#0b3963] to-[#051a30] text-white'
              }`}
            >
              <OrnateCornerBrackets
                variant={isSplendor ? 'brass' : isAvalon ? 'avalon' : 'nautical'}
                size={22}
              />
              <div className="flex items-center justify-between border-b border-white/15 pb-3">
                <div className="flex items-center gap-2 text-base font-black">
                  <Power className="h-5 w-5 text-rose-400" />
                  <span>关闭房间 {currentRoom.roomCode}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setCloseConfirmOpen(false)}
                  {...tip('取消返回牌桌', '继续留在当前牌桌对局。', undefined, theme)}
                  className="rounded-lg p-1 hover:bg-white/10"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <p className="mt-3 text-xs leading-relaxed opacity-90">
                关闭后将立刻终止房间内所有计时器与对局状态，把房内全部玩家和 AI 陪练清退出去，原房间码随即作废。
              </p>

              <div className="mt-5 flex flex-col gap-2.5">
                <button
                  type="button"
                  disabled={closingRoom}
                  onClick={() => void handleCloseAndEvict(true)}
                  {...tip(
                    '清退全员并重开新房',
                    '清走所有当前人员，并自动用当前游戏与 DLC 配置给你生成一个新房号！',
                    '推荐',
                    theme,
                  )}
                  className="ticket-notch flex w-full items-center justify-center gap-2 border-2 border-amber-300 bg-amber-400 px-4 py-2.5 text-sm font-black text-stone-950 shadow-lg hover:bg-amber-300 disabled:opacity-50"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>清退全员 · 立即重开新房</span>
                </button>

                <button
                  type="button"
                  disabled={closingRoom}
                  onClick={() => void handleCloseAndEvict(false)}
                  {...tip(
                    '关闭房间回工作台',
                    '彻底关闭房间并把全员送回桌游工作台首页。',
                    undefined,
                    theme,
                  )}
                  className="ticket-notch flex w-full items-center justify-center gap-2 border-2 border-rose-400/75 bg-rose-950/85 px-4 py-2.5 text-sm font-black text-rose-100 hover:bg-rose-800 disabled:opacity-50"
                >
                  <Power className="h-4 w-4 text-rose-300" />
                  <span>关闭房间 · 清退全员回工作台</span>
                </button>

                <button
                  type="button"
                  onClick={() => setCloseConfirmOpen(false)}
                  {...tip('暂不关闭', '关闭弹窗继续当前牌局。', undefined, theme)}
                  className="rounded-xl py-2 text-xs font-bold opacity-75 hover:bg-white/10"
                >
                  取消，继续游戏
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Interactive Spotlight + Speech Bubble UI Tour */}
      <GameSpotlightTour
        open={tourOpen && !ceremonyOpen && !rulebookOpen && view.phase !== 'FINISHED'}
        gameId={currentRoom.gameId}
        theme={theme}
        onClose={(seen) => handleCloseTour(seen)}
      />

      {/* Illustrated Hardcover Rulebook Manual */}
      <GameRulebookModal
        open={rulebookOpen}
        gameId={currentRoom.gameId}
        theme={theme}
        onClose={() => setRulebookOpen(false)}
        onStartTour={() => setTourOpen(true)}
      />

      {/* Post-Match Result Summary Overlay */}
      <MatchResultModal
        open={view.phase === 'FINISHED' && Boolean(matchSummary)}
        summary={matchSummary}
        theme={theme}
        playerAvatars={playerAvatars}
        isHost={isHost}
        onCloseRoom={() => void handleCloseAndEvict(false)}
        onReopenRoom={() => void handleCloseAndEvict(true)}
        onBackToShelf={handleLeaveToShelf}
      />
    </div>
  );
}
