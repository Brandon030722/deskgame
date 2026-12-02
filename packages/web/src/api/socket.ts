import { io, type Socket } from 'socket.io-client';
import type {
  CommandAck,
  PlatformPresenceSnapshot,
  RoomActionAck,
  RoomChatMessage,
  RoomClosedEvent,
  RoomState,
} from '@deskgame/shared';
import { useAuthStore } from '../stores/useAuthStore';
import { useEventQueueStore } from '../stores/useEventQueueStore';
import { useGameViewStore, type AnyPlayerGameView } from '../stores/useGameViewStore';
import { useRoomStore } from '../stores/useRoomStore';
import { SERVER_BASE_URL } from './endpoint';
import { apiFetchMatchResult } from './http';

let socketInstance: Socket | null = null;
let socketToken: string | null = null;

function createCommandId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `cmd_${crypto.randomUUID()}`;
  }
  return `cmd_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function ensureSocketConnected(): Socket | null {
  const token = useAuthStore.getState().token;
  if (!token) return null;

  if (socketInstance && socketToken === token) {
    if (!socketInstance.connected) {
      socketInstance.connect();
    }
    return socketInstance;
  }

  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }

  socketToken = token;
  const sock = io(SERVER_BASE_URL || undefined, {
    auth: { token },
    autoConnect: true,
    reconnection: true,
    reconnectionDelay: 600,
    reconnectionDelayMax: 3000,
    transports: ['websocket', 'polling'],
  });

  sock.on('connect', () => {
    useRoomStore.getState().setSocketStatus(true, false);
    const activeRoom = useRoomStore.getState().currentRoom;
    const pwd = useRoomStore.getState().joinedRoomPassword;
    if (activeRoom && activeRoom.status !== 'CLOSED') {
      sock.emit(
        'room:join',
        {
          roomCode: activeRoom.roomCode,
          ...(pwd ? { roomPassword: pwd } : {}),
        },
        (ack: RoomActionAck) => {
          if (ack && !ack.ok) {
            useGameViewStore.getState().clearGameView();
            useEventQueueStore.getState().clearEvents();
            useRoomStore.getState().clearRoom();
            useRoomStore.getState().setLobbyModalOpen(false);
            useEventQueueStore
              .getState()
              .setToast(ack.errorMessage ?? '房间已关闭或已失效，已返回桌游工作台');
          }
        },
      );
    }
  });

  sock.on('disconnect', () => {
    const hasRoom = Boolean(useRoomStore.getState().currentRoom);
    useRoomStore.getState().setSocketStatus(false, hasRoom);
  });

  sock.on('connect_error', (err) => {
    if (err.message === 'UNAUTHORIZED') {
      useAuthStore.getState().clearSession();
      disconnectSocket();
    }
  });

  sock.on('room:state', (room: RoomState) => {
    useRoomStore.getState().setCurrentRoom(room);
    if (room.status === 'FINISHED') {
      void apiFetchMatchResult(room.roomId)
        .then((res) => {
          useGameViewStore.getState().setMatchSummary(res.summary);
        })
        .catch(() => {});
    }
  });

  sock.on('room:chat', (msg: RoomChatMessage) => {
    useRoomStore.getState().appendChatMessage(msg);
  });

  sock.on('platform:presence', (snap: PlatformPresenceSnapshot) => {
    useRoomStore.getState().setPresence(snap);
  });

  sock.on('room:closed', (ev: RoomClosedEvent) => {
    const activeRoom = useRoomStore.getState().currentRoom;
    if (!activeRoom || activeRoom.roomId !== ev.roomId) return;
    useGameViewStore.getState().clearGameView();
    useEventQueueStore.getState().clearEvents();
    useRoomStore.getState().clearRoom();
    useRoomStore.getState().setLobbyModalOpen(false);
    const myId = useAuthStore.getState().user?.id;
    useEventQueueStore
      .getState()
      .setToast(
        ev.closedByUserId === myId
          ? `房间 ${ev.roomCode} 已关闭，全部成员已清出`
          : `房主 ${ev.closedByNickname} 已关闭房间 ${ev.roomCode}${
              ev.reopenedRoomCode ? `（新房号：${ev.reopenedRoomCode}）` : ''
            }`,
      );
  });

  sock.on('game:view_sync', (payload: { roomId: string; view: AnyPlayerGameView }) => {
    useGameViewStore.getState().setViewSync(payload.roomId, payload.view);
    if (payload.view.phase === 'FINISHED') {
      void apiFetchMatchResult(payload.roomId)
        .then((res) => {
          useGameViewStore.getState().setMatchSummary(res.summary);
        })
        .catch(() => {});
    }
  });

  sock.on('game:events', (payload: { roomId: string; seq: number; events: unknown[] }) => {
    useEventQueueStore.getState().enqueueEvents(payload.seq, payload.events);
  });

  socketInstance = sock;
  return sock;
}

export function disconnectSocket(): void {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
  socketToken = null;
  useRoomStore.getState().setSocketStatus(false, false);
}

function emitAck<T>(event: string, payload: unknown): Promise<T> {
  return new Promise((resolve, reject) => {
    const sock = ensureSocketConnected();
    if (!sock) {
      reject(new Error('请先通过桌游工作台通行证验证'));
      return;
    }

    const send = () => {
      sock.timeout(8000).emit(event, payload, (err: unknown, ack: T) => {
        if (err) {
          reject(new Error('网络响应超时，请稍后重试'));
          return;
        }
        resolve(ack);
      });
    };

    if (sock.connected) {
      send();
    } else {
      sock.once('connect', send);
    }
  });
}

export function joinRoomSocket(payload: {
  roomCode: string;
  roomPassword?: string;
  asSpectator?: boolean;
}): Promise<RoomActionAck> {
  if (payload.roomPassword !== undefined) {
    useRoomStore.getState().setJoinedRoomPassword(payload.roomPassword);
  }
  return emitAck<RoomActionAck>('room:join', payload);
}

export function leaveRoomSocket(roomId: string): Promise<RoomActionAck> {
  return emitAck<RoomActionAck>('room:leave', { roomId });
}

export async function closeRoomSocket(roomId: string, reopen = false): Promise<RoomActionAck> {
  const ack = await emitAck<RoomActionAck>('room:close', { roomId, reopen });
  if (ack.ok) {
    useGameViewStore.getState().clearGameView();
    useEventQueueStore.getState().clearEvents();
    if (reopen && ack.room) {
      useRoomStore.getState().setCurrentRoom(ack.room);
      useRoomStore.getState().setLobbyModalOpen(true);
      useEventQueueStore
        .getState()
        .setToast(`已清退原房间全员，并为你重开新房 ${ack.room.roomCode}！`);
    } else {
      useRoomStore.getState().clearRoom();
      useRoomStore.getState().setLobbyModalOpen(false);
      useEventQueueStore.getState().setToast('房间已关闭，全部成员已清回桌游工作台');
    }
  }
  return ack;
}

export function setReadySocket(roomId: string, ready: boolean): Promise<RoomActionAck> {
  return emitAck<RoomActionAck>('room:ready', { roomId, ready });
}

export function changeSeatSocket(roomId: string, seatIndex: number): Promise<RoomActionAck> {
  return emitAck<RoomActionAck>('room:seat', { roomId, seatIndex });
}

export function addBotSocket(roomId: string): Promise<RoomActionAck> {
  return emitAck<RoomActionAck>('room:add_bot', { roomId });
}

export function removeBotSocket(roomId: string): Promise<RoomActionAck> {
  return emitAck<RoomActionAck>('room:remove_bot', { roomId });
}

export function configureRoomSocket(payload: {
  roomId: string;
  enabledDlcs: string[];
  roomPassword?: string;
}): Promise<RoomActionAck> {
  return emitAck<RoomActionAck>('room:configure', payload);
}

export function startGameSocket(roomId: string): Promise<RoomActionAck> {
  return emitAck<RoomActionAck>('room:start', { roomId });
}

export function notifyCeremonyDoneSocket(roomId: string): Promise<RoomActionAck> {
  return emitAck<RoomActionAck>('room:ceremony_done', { roomId });
}

export function sendRoomChatSocket(roomId: string, text: string): Promise<RoomActionAck> {
  return emitAck<RoomActionAck>('room:chat', { roomId, text });
}

export async function dispatchGameCommand(
  roomId: string,
  expectedSeq: number,
  command: unknown,
): Promise<CommandAck> {
  const gv = useGameViewStore.getState();
  if (gv.commandPending) {
    return {
      ok: false,
      commandId: 'busy',
      errorCode: 'BUSY',
      errorMessage: '指令正在确认中',
    };
  }

  gv.setCommandPending(true);
  const commandId = createCommandId();
  try {
    const ack = await emitAck<CommandAck>('game:command', {
      roomId,
      commandId,
      expectedSeq,
      command,
    });
    if (!ack.ok && ack.errorMessage) {
      useEventQueueStore.getState().setToast(ack.errorMessage);
    }
    return ack;
  } catch (err) {
    const msg = err instanceof Error ? err.message : '指令发送失败';
    useEventQueueStore.getState().setToast(msg);
    return {
      ok: false,
      commandId,
      errorCode: 'NETWORK_ERROR',
      errorMessage: msg,
    };
  } finally {
    useGameViewStore.getState().setCommandPending(false);
  }
}
