import crypto from 'node:crypto';
import type { FastifyBaseLogger } from 'fastify';
import type { Server as HttpServer } from 'node:http';
import { Server, type Socket } from 'socket.io';
import {
  ErrorCode,
  GameCommandEnvelopeSchema,
  RoomBotManageSchema,
  RoomCeremonyDoneSchema,
  RoomChatSchema,
  RoomCloseSchema,
  RoomConfigureSchema,
  RoomJoinSchema,
  RoomLeaveSchema,
  RoomReadySchema,
  RoomSeatSchema,
  RoomStartSchema,
  type CommandAck,
  type RoomActionAck,
  type RoomChatMessage,
  type RoomClosedEvent,
  type UserProfile,
} from '@deskgame/shared';
import type { AuthService } from '../auth/service.js';
import type { BaseGameState, GameRegistry } from '../engine/index.js';
import { BotRunner } from './bot-runner.js';
import type { PresenceService } from './presence-service.js';
import { PlatformError, type ActiveRoomRecord, type RoomManager } from './room-manager.js';

interface SocketData {
  user: UserProfile;
  joinedRoomIds: Set<string>;
}

function errorAck(err: unknown): RoomActionAck {
  if (err instanceof PlatformError) {
    return { ok: false, errorCode: err.code, errorMessage: err.message };
  }
  return {
    ok: false,
    errorCode: ErrorCode.INTERNAL_ERROR,
    errorMessage: err instanceof Error ? err.message : '服务器内部错误',
  };
}

export interface AttachedGateway {
  io: Server;
  dispose: () => void;
}

export function attachSocketGateway(
  httpServer: HttpServer,
  authService: AuthService,
  roomManager: RoomManager,
  registry: GameRegistry,
  logger: FastifyBaseLogger,
  botInitialDelayMs = 4200,
  presenceService?: PresenceService,
): AttachedGateway {
  const io = new Server(httpServer, {
    cors: { origin: true, credentials: true },
    pingInterval: 20_000,
    pingTimeout: 20_000,
    transports: ['websocket', 'polling'],
  });

  const emitPresenceBroadcast = async (): Promise<void> => {
    if (!presenceService) return;
    try {
      const snap = await presenceService.buildSnapshot();
      io.emit('platform:presence', snap);
    } catch {
      // ignore transient presence errors
    }
  };

  io.use((socket, next) => {
    const rawToken =
      typeof socket.handshake.auth?.token === 'string'
        ? socket.handshake.auth.token
        : undefined;
    const user = authService.authenticateToken(rawToken);
    if (!user) {
      next(new Error(ErrorCode.UNAUTHORIZED));
      return;
    }
    (socket.data as SocketData).user = user;
    (socket.data as SocketData).joinedRoomIds = new Set();
    next();
  });

  const pushViewToSocket = (
    socket: Socket,
    record: ActiveRoomRecord,
    events: unknown[] = [],
  ): void => {
    if (!record.gameState) return;
    const mod = registry.get(record.gameId);
    if (!mod) return;
    const user = (socket.data as SocketData).user;
    const isSeated = record.seats.some((s) => s.userId === user.id);
    const view = isSeated
      ? mod.projectViewForPlayer(record.gameState, user.id)
      : mod.projectViewForSpectator(record.gameState);
    socket.emit('game:view_sync', { roomId: record.roomId, view });
    if (events.length > 0) {
      socket.emit('game:events', { roomId: record.roomId, seq: record.gameState.seq, events });
    }
  };

  const broadcastGameState = async (
    record: ActiveRoomRecord,
    state: BaseGameState,
    events: unknown[],
  ): Promise<void> => {
    const mod = registry.get(record.gameId);
    if (!mod) return;
    const sockets = await io.in(record.roomId).fetchSockets();
    for (const sock of sockets) {
      const user = (sock.data as SocketData).user;
      const isSeated = record.seats.some((s) => s.userId === user.id);
      // Anti-cheat: strictly project view per recipient; NEVER emit FullGameState!
      const view = isSeated
        ? mod.projectViewForPlayer(state, user.id)
        : mod.projectViewForSpectator(state);
      sock.emit('game:view_sync', { roomId: record.roomId, view });
      if (events.length > 0) {
        sock.emit('game:events', { roomId: record.roomId, seq: state.seq, events });
      }
    }
  };

  const botRunner = new BotRunner(
    roomManager,
    registry,
    logger,
    async (record, roomState, state, events) => {
      if (roomState && roomState.status === 'FINISHED') {
        io.to(record.roomId).emit('room:state', roomState);
      }
      await broadcastGameState(record, state, events);
    },
    280,
    botInitialDelayMs,
  );

  roomManager.setRoomDissolvedListener((dissolvedRoomId) => {
    botRunner.cancelRoom(dissolvedRoomId);
    void emitPresenceBroadcast();
  });

  const detachUserSocketsFromRoom = async (userId: string, roomId: string): Promise<void> => {
    const sockets = await io.in(roomId).fetchSockets();
    for (const s of sockets) {
      const sd = s.data as SocketData;
      if (sd.user?.id === userId) {
        sd.joinedRoomIds?.delete(roomId);
        await s.leave(roomId);
      }
    }
  };

  io.on('connection', (socket) => {
    const data = socket.data as SocketData;
    if (presenceService) {
      presenceService.registerSocket(socket.id, data.user);
      void emitPresenceBroadcast();
    }

    socket.on('room:join', async (rawPayload: unknown, cb?: (ack: RoomActionAck) => void) => {
      try {
        const parsed = RoomJoinSchema.safeParse(rawPayload);
        if (!parsed.success) {
          cb?.({ ok: false, errorCode: ErrorCode.INVALID_SCHEMA, errorMessage: '进房参数无效' });
          return;
        }
        // Validate target room & password first before leaving previous room
        const targetPreview = roomManager.verifyJoinTarget(
          data.user,
          parsed.data.roomCode,
          parsed.data.asSpectator,
          parsed.data.roomPassword,
        );

        // Enforce single room per user: leave & auto-dissolve any other room this user was in
        const evictions = await roomManager.evictUserFromOtherRooms(
          data.user.id,
          targetPreview.roomId,
        );
        for (const ev of evictions) {
          await detachUserSocketsFromRoom(data.user.id, ev.roomId);
          if (ev.roomState) {
            io.to(ev.roomId).emit('room:state', ev.roomState);
          }
        }

        const { room, record } = await roomManager.joinRoom(
          data.user,
          parsed.data.roomCode,
          parsed.data.asSpectator,
          parsed.data.roomPassword,
        );
        await socket.join(room.roomId);
        data.joinedRoomIds.add(room.roomId);

        io.to(room.roomId).emit('room:state', room);
        if (record.gameState) {
          pushViewToSocket(socket, record);
          botRunner.scheduleIfNeeded(record);
        }
        void emitPresenceBroadcast();
        cb?.({ ok: true, roomId: room.roomId });
      } catch (err) {
        cb?.(errorAck(err));
      }
    });

    socket.on('room:leave', async (rawPayload: unknown, cb?: (ack: RoomActionAck) => void) => {
      try {
        const parsed = RoomLeaveSchema.safeParse(rawPayload);
        if (!parsed.success) {
          cb?.({ ok: false, errorCode: ErrorCode.INVALID_SCHEMA, errorMessage: '参数无效' });
          return;
        }
        const roomState = await roomManager.leaveRoom(data.user.id, parsed.data.roomId);
        await socket.leave(parsed.data.roomId);
        data.joinedRoomIds.delete(parsed.data.roomId);
        if (roomState) {
          io.to(parsed.data.roomId).emit('room:state', roomState);
        }
        void emitPresenceBroadcast();
        cb?.({ ok: true, roomId: parsed.data.roomId });
      } catch (err) {
        cb?.(errorAck(err));
      }
    });

    socket.on('room:close', async (rawPayload: unknown, cb?: (ack: RoomActionAck) => void) => {
      try {
        const parsed = RoomCloseSchema.safeParse(rawPayload);
        if (!parsed.success) {
          cb?.({ ok: false, errorCode: ErrorCode.INVALID_SCHEMA, errorMessage: '关闭房间参数无效' });
          return;
        }
        const res = await roomManager.closeRoom(data.user, parsed.data.roomId, parsed.data.reopen);
        botRunner.cancelRoom(res.closedRoomId);

        const closedEvent: RoomClosedEvent = {
          roomId: res.closedRoomId,
          roomCode: res.closedRoomCode,
          gameId: res.gameId,
          closedByUserId: data.user.id,
          closedByNickname: data.user.nickname,
          ...(res.reopenedRoom ? { reopenedRoomCode: res.reopenedRoom.roomCode } : {}),
        };
        io.to(res.closedRoomId).emit('room:closed', closedEvent);

        const memberSockets = await io.in(res.closedRoomId).fetchSockets();
        for (const s of memberSockets) {
          (s.data as SocketData).joinedRoomIds?.delete(res.closedRoomId);
          await s.leave(res.closedRoomId);
        }

        if (res.reopenedRoom) {
          const joined = await roomManager.joinRoom(data.user, res.reopenedRoom.roomCode);
          await socket.join(joined.room.roomId);
          data.joinedRoomIds.add(joined.room.roomId);
          socket.emit('room:state', joined.room);
          void emitPresenceBroadcast();
          cb?.({
            ok: true,
            roomId: joined.room.roomId,
            room: joined.room,
            reopenedRoomCode: joined.room.roomCode,
          });
          return;
        }

        void emitPresenceBroadcast();
        cb?.({ ok: true, roomId: res.closedRoomId });
      } catch (err) {
        cb?.(errorAck(err));
      }
    });

    socket.on('room:ready', async (rawPayload: unknown, cb?: (ack: RoomActionAck) => void) => {
      try {
        const parsed = RoomReadySchema.safeParse(rawPayload);
        if (!parsed.success) {
          cb?.({ ok: false, errorCode: ErrorCode.INVALID_SCHEMA, errorMessage: '参数无效' });
          return;
        }
        const roomState = await roomManager.setReady(
          data.user.id,
          parsed.data.roomId,
          parsed.data.ready,
        );
        io.to(roomState.roomId).emit('room:state', roomState);
        cb?.({ ok: true, roomId: roomState.roomId });
      } catch (err) {
        cb?.(errorAck(err));
      }
    });

    socket.on('room:seat', async (rawPayload: unknown, cb?: (ack: RoomActionAck) => void) => {
      try {
        const parsed = RoomSeatSchema.safeParse(rawPayload);
        if (!parsed.success) {
          cb?.({ ok: false, errorCode: ErrorCode.INVALID_SCHEMA, errorMessage: '参数无效' });
          return;
        }
        const roomState = await roomManager.changeSeat(
          data.user.id,
          parsed.data.roomId,
          parsed.data.seatIndex,
        );
        io.to(roomState.roomId).emit('room:state', roomState);
        cb?.({ ok: true, roomId: roomState.roomId });
      } catch (err) {
        cb?.(errorAck(err));
      }
    });

    socket.on('room:add_bot', async (rawPayload: unknown, cb?: (ack: RoomActionAck) => void) => {
      try {
        const parsed = RoomBotManageSchema.safeParse(rawPayload);
        if (!parsed.success) {
          cb?.({ ok: false, errorCode: ErrorCode.INVALID_SCHEMA, errorMessage: '参数无效' });
          return;
        }
        const roomState = await roomManager.addBotSeat(data.user.id, parsed.data.roomId);
        io.to(roomState.roomId).emit('room:state', roomState);
        cb?.({ ok: true, roomId: roomState.roomId });
      } catch (err) {
        cb?.(errorAck(err));
      }
    });

    socket.on('room:remove_bot', async (rawPayload: unknown, cb?: (ack: RoomActionAck) => void) => {
      try {
        const parsed = RoomBotManageSchema.safeParse(rawPayload);
        if (!parsed.success) {
          cb?.({ ok: false, errorCode: ErrorCode.INVALID_SCHEMA, errorMessage: '参数无效' });
          return;
        }
        const roomState = await roomManager.removeBotSeat(data.user.id, parsed.data.roomId);
        io.to(roomState.roomId).emit('room:state', roomState);
        cb?.({ ok: true, roomId: roomState.roomId });
      } catch (err) {
        cb?.(errorAck(err));
      }
    });

    socket.on('room:configure', async (rawPayload: unknown, cb?: (ack: RoomActionAck) => void) => {
      try {
        const parsed = RoomConfigureSchema.safeParse(rawPayload);
        if (!parsed.success) {
          cb?.({ ok: false, errorCode: ErrorCode.INVALID_SCHEMA, errorMessage: '扩展配置参数无效' });
          return;
        }
        const roomState = await roomManager.configureRoom(
          data.user.id,
          parsed.data.roomId,
          parsed.data.enabledDlcs,
          parsed.data.options,
          parsed.data.roomPassword,
        );
        io.to(roomState.roomId).emit('room:state', roomState);
        cb?.({ ok: true, roomId: roomState.roomId });
      } catch (err) {
        cb?.(errorAck(err));
      }
    });

    socket.on('room:start', async (rawPayload: unknown, cb?: (ack: RoomActionAck) => void) => {
      try {
        const parsed = RoomStartSchema.safeParse(rawPayload);
        if (!parsed.success) {
          cb?.({ ok: false, errorCode: ErrorCode.INVALID_SCHEMA, errorMessage: '参数无效' });
          return;
        }
        const { room, record } = await roomManager.startGame(data.user.id, parsed.data.roomId);
        io.to(room.roomId).emit('room:state', room);
        if (record.gameState) {
          await broadcastGameState(record, record.gameState, [
            { type: 'GAME_STARTED', playerIds: room.seats.map((s) => s.userId) },
          ]);
          botRunner.scheduleIfNeeded(record);
        }
        cb?.({ ok: true, roomId: room.roomId });
      } catch (err) {
        cb?.(errorAck(err));
      }
    });

    socket.on('room:ceremony_done', (rawPayload: unknown, cb?: (ack: RoomActionAck) => void) => {
      const parsed = RoomCeremonyDoneSchema.safeParse(rawPayload);
      if (!parsed.success) {
        cb?.({ ok: false, errorCode: ErrorCode.INVALID_SCHEMA, errorMessage: '参数无效' });
        return;
      }
      const record = roomManager.markCeremonyDone(data.user.id, parsed.data.roomId);
      if (record && record.gameState) {
        botRunner.scheduleIfNeeded(record);
      }
      cb?.({ ok: true, roomId: parsed.data.roomId });
    });

    socket.on('room:chat', (rawPayload: unknown, cb?: (ack: RoomActionAck) => void) => {
      const parsed = RoomChatSchema.safeParse(rawPayload);
      if (!parsed.success) {
        cb?.({ ok: false, errorCode: ErrorCode.INVALID_SCHEMA, errorMessage: '聊天内容无效' });
        return;
      }
      if (!data.joinedRoomIds.has(parsed.data.roomId)) {
        cb?.({ ok: false, errorCode: ErrorCode.NOT_IN_ROOM, errorMessage: '尚未加入该房间' });
        return;
      }
      const msg: RoomChatMessage = {
        id: `msg_${crypto.randomUUID()}`,
        roomId: parsed.data.roomId,
        userId: data.user.id,
        nickname: data.user.nickname,
        text: parsed.data.text,
        createdAt: new Date().toISOString(),
      };
      io.to(parsed.data.roomId).emit('room:chat', msg);
      cb?.({ ok: true, roomId: parsed.data.roomId });
    });

    socket.on('game:command', async (rawPayload: unknown, cb?: (ack: CommandAck) => void) => {
      const parsed = GameCommandEnvelopeSchema.safeParse(rawPayload);
      if (!parsed.success) {
        const fallbackId =
          typeof rawPayload === 'object' &&
          rawPayload !== null &&
          typeof (rawPayload as Record<string, unknown>).commandId === 'string'
            ? ((rawPayload as Record<string, unknown>).commandId as string)
            : 'unknown';
        cb?.({
          ok: false,
          commandId: fallbackId,
          errorCode: ErrorCode.INVALID_SCHEMA,
          errorMessage: '指令信封格式错误',
        });
        return;
      }

      try {
        const res = await roomManager.executeGameCommand(data.user.id, parsed.data);
        cb?.(res.ack);
        if (res.ack.ok && res.record && res.record.gameState) {
          if (res.roomState && res.roomState.status === 'FINISHED') {
            io.to(res.record.roomId).emit('room:state', res.roomState);
          }
          await broadcastGameState(res.record, res.record.gameState, res.events ?? []);
          botRunner.scheduleIfNeeded(res.record);
        }
      } catch (err) {
        logger.error({ err }, 'Unhandled error executing game command');
        cb?.({
          ok: false,
          commandId: parsed.data.commandId,
          errorCode: ErrorCode.INTERNAL_ERROR,
          errorMessage: '执行指令时发生服务器内部错误',
        });
      }
    });

    socket.on('disconnect', async () => {
      for (const roomId of data.joinedRoomIds) {
        const updated = await roomManager.markOffline(data.user.id, roomId);
        if (updated) {
          io.to(roomId).emit('room:state', updated);
        }
      }
      data.joinedRoomIds.clear();
      if (presenceService) {
        presenceService.unregisterSocket(socket.id);
        void emitPresenceBroadcast();
      }
    });
  });

  return {
    io,
    dispose: () => botRunner.dispose(),
  };
}
