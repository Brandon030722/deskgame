import { useCallback, useEffect, useRef } from 'react';
import { apiCreateRoom, apiFetchMe } from './api/http';
import { ensureSocketConnected, joinRoomSocket } from './api/socket';
import { GameTooltipLayer } from './design/GameTooltip';
import { PassportGateModal } from './design/OjoControls';
import { GameTableShell } from './shell/GameTableShell';
import { useAuthStore } from './stores/useAuthStore';
import { useEventQueueStore } from './stores/useEventQueueStore';
import { useGameViewStore } from './stores/useGameViewStore';
import { useRoomStore } from './stores/useRoomStore';
import { BookshelfHome, type GameId } from './views/BookshelfHome';
import { RoomLobbyModal } from './views/RoomLobbyModal';

function parseRoomCodeFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const search = new URLSearchParams(window.location.search);
  const queryCode = search.get('room');
  if (queryCode && queryCode.trim().length >= 4) {
    return queryCode.trim().toUpperCase();
  }
  const pathMatch = window.location.pathname.match(/^\/room\/([a-zA-Z0-9_-]{4,16})$/i);
  return pathMatch ? pathMatch[1].toUpperCase() : null;
}

export function App() {
  const token = useAuthStore((s) => s.token);
  const user = useAuthStore((s) => s.user);
  const passportModalOpen = useAuthStore((s) => s.passportModalOpen);

  const currentRoom = useRoomStore((s) => s.currentRoom);
  const lobbyModalOpen = useRoomStore((s) => s.lobbyModalOpen);
  const gameView = useGameViewStore((s) => s.view);
  const activeToast = useEventQueueStore((s) => s.activeToast);

  const pendingBoxGameRef = useRef<GameId | null>(null);

  const openNewGameRoom = useCallback(async (gameId: GameId) => {
    try {
      const defaultDlcs =
        gameId === 'uno'
          ? ['stacking']
          : gameId === 'catan'
            ? ['friendly_robber']
            : gameId === 'fengsheng'
              ? ['urgent_telegraph']
              : [];
      const { room } = await apiCreateRoom({ gameId, enabledDlcs: defaultDlcs });
      const ack = await joinRoomSocket({ roomCode: room.roomCode });
      if (ack.ok) {
        useRoomStore.getState().setLobbyModalOpen(true);
      } else {
        useEventQueueStore.getState().setToast(ack.errorMessage ?? '创建或进入房间失败');
      }
    } catch (err) {
      useEventQueueStore
        .getState()
        .setToast(err instanceof Error ? err.message : '无法连接服务器');
    }
  }, []);

  const joinRoomByCode = useCallback(
    async (roomCode: string, pwd?: string): Promise<{ ok: boolean; error?: string }> => {
      try {
        const ack = await joinRoomSocket({
          roomCode: roomCode.trim().toUpperCase(),
          ...(pwd ? { roomPassword: pwd } : {}),
        });
        if (ack.ok) {
          useRoomStore.getState().setLobbyModalOpen(true);
          return { ok: true };
        }
        return { ok: false, error: ack.errorMessage ?? '无法加入房间' };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : '加入失败' };
      }
    },
    [],
  );

  // Restore JWT session & handle ?room=XXXXXX deep invite links on mount
  useEffect(() => {
    const inviteCodeFromUrl = parseRoomCodeFromUrl();
    if (inviteCodeFromUrl) {
      useAuthStore.getState().setPendingInviteRoomCode(inviteCodeFromUrl);
    }

    const curToken = useAuthStore.getState().token;
    if (curToken) {
      void apiFetchMe()
        .then(({ user: me }) => {
          useAuthStore.getState().setSession(curToken, me);
          ensureSocketConnected();
          if (inviteCodeFromUrl) {
            useAuthStore.getState().setPendingInviteRoomCode(null);
            void joinRoomByCode(inviteCodeFromUrl);
          }
        })
        .catch(() => {
          if (inviteCodeFromUrl) {
            useAuthStore.getState().setPassportModalOpen(true);
          }
        });
    } else if (inviteCodeFromUrl) {
      useAuthStore.getState().setPassportModalOpen(true);
    }
  }, [joinRoomByCode]);

  const handleRequestOpenBox = (gameId: GameId) => {
    if (!token || !user) {
      pendingBoxGameRef.current = gameId;
      useAuthStore.getState().setPassportModalOpen(true);
      return;
    }
    ensureSocketConnected();
    void openNewGameRoom(gameId);
  };

  const handlePassportConfirmed = () => {
    const pendingInvite = useAuthStore.getState().pendingInviteRoomCode;
    if (pendingInvite) {
      useAuthStore.getState().setPendingInviteRoomCode(null);
      void joinRoomByCode(pendingInvite);
      return;
    }
    const pendingBox = pendingBoxGameRef.current;
    if (pendingBox) {
      pendingBoxGameRef.current = null;
      void openNewGameRoom(pendingBox);
    }
  };

  const inLiveMatch = Boolean(currentRoom && gameView);

  return (
    <div className="min-h-screen bg-[#120b07]">
      {inLiveMatch ? (
        <GameTableShell
          onBackToShelf={() => {
            useRoomStore.getState().setLobbyModalOpen(false);
          }}
        />
      ) : (
        <BookshelfHome
          onRequestOpenBox={handleRequestOpenBox}
          onJoinCodeWithOptionalPwd={joinRoomByCode}
        />
      )}

      <PassportGateModal
        open={passportModalOpen}
        currentNickname={user?.nickname ?? '桌游玩家'}
        onClose={() => {
          pendingBoxGameRef.current = null;
          useAuthStore.getState().setPassportModalOpen(false);
        }}
        onConfirm={handlePassportConfirmed}
      />

      {!inLiveMatch && lobbyModalOpen && currentRoom && (
        <RoomLobbyModal
          open={lobbyModalOpen}
          onClose={() => useRoomStore.getState().setLobbyModalOpen(false)}
        />
      )}

      {!inLiveMatch && activeToast && (
        <div className="pointer-events-none fixed left-1/2 top-5 z-[95] -translate-x-1/2">
          <div className="ticket-notch border-2 border-amber-300/80 bg-[#1e120a]/95 px-5 py-2 text-xs font-black text-amber-100 shadow-2xl backdrop-blur-md">
            {activeToast}
          </div>
        </div>
      )}

      <GameTooltipLayer />
    </div>
  );
}
