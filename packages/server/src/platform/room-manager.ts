import crypto from 'node:crypto';
import {
  AI_GIRL_AVATARS,
  ErrorCode,
  resolveUserAvatar,
  type CommandAck,
  type GameCommandEnvelope,
  type RoomSeat,
  type RoomSpectator,
  type RoomState,
  type RoomStatus,
  type RoomSummary,
  type UserProfile,
} from '@deskgame/shared';
import type { AppConfig } from '../config/env.js';
import type { GamePersistenceRepository, RoomRepository } from '../db/repositories.js';
import {
  DeterministicRNG,
  type BaseGameState,
  type GameRegistry,
  type IGameModule,
  type RoomExecutionQueue,
} from '../engine/index.js';

export class PlatformError extends Error {
  constructor(
    public readonly code: ErrorCode,
    message: string,
    public readonly statusCode = 400,
  ) {
    super(message);
  }
}

export interface ActiveRoomRecord {
  roomId: string;
  roomCode: string;
  gameId: string;
  hostUserId: string;
  status: RoomStatus;
  enabledDlcs: string[];
  options: Record<string, unknown>;
  seats: RoomSeat[];
  spectators: RoomSpectator[];
  createdAt: string;
  gameState: BaseGameState | null;
  ceremonyPendingUsers?: Set<string>;
  ceremonyHoldUntil?: number;
}

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const BOT_PERSONAS = AI_GIRL_AVATARS.map((ai) => ({
  nickname: ai.label,
  avatar: ai.src,
}));

function hashRoomPassword(password: string): string {
  return crypto.createHash('sha256').update(password).digest('hex');
}

function publicRoomOptions(options: Record<string, unknown>): Record<string, unknown> {
  const clean = { ...options };
  delete clean.__passwordHash;
  return clean;
}

function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 6; i += 1) {
    const idx = crypto.randomInt(0, ROOM_CODE_ALPHABET.length);
    code += ROOM_CODE_ALPHABET[idx];
  }
  return code;
}

function isHumanSeat(seat: RoomSeat): boolean {
  return !seat.isBot && !seat.userId.startsWith('bot_');
}

function countOnlineHumans(room: ActiveRoomRecord): number {
  const onlineSeats = room.seats.filter((s) => isHumanSeat(s) && s.online).length;
  const onlineSpecs = room.spectators.filter((sp) => sp.online).length;
  return onlineSeats + onlineSpecs;
}

export interface RoomEvictionResult {
  roomId: string;
  roomCode: string;
  dissolved: boolean;
  roomState: RoomState | null;
}

export class RoomManager {
  private readonly roomsById = new Map<string, ActiveRoomRecord>();
  private readonly roomIdByCode = new Map<string, string>();
  private readonly emptyRoomTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private onRoomDissolved?: (roomId: string, roomCode: string) => void;
  private disposed = false;

  constructor(
    private readonly registry: GameRegistry,
    private readonly roomRepo: RoomRepository,
    private readonly persistenceRepo: GamePersistenceRepository,
    private readonly queue: RoomExecutionQueue,
    private readonly config: AppConfig,
    private readonly emptyWaitingGraceMs = 15_000,
    private readonly emptyPlayingGraceMs = 60_000,
  ) {}

  setRoomDissolvedListener(listener: (roomId: string, roomCode: string) => void): void {
    this.onRoomDissolved = listener;
  }

  dispose(): void {
    this.disposed = true;
    for (const t of this.emptyRoomTimers.values()) {
      clearTimeout(t);
    }
    this.emptyRoomTimers.clear();
  }

  private cancelEmptyDissolveTimer(roomId: string): void {
    const t = this.emptyRoomTimers.get(roomId);
    if (t) {
      clearTimeout(t);
      this.emptyRoomTimers.delete(roomId);
    }
  }

  private dissolveRoomLocked(room: ActiveRoomRecord): void {
    this.cancelEmptyDissolveTimer(room.roomId);
    const closedCode = room.roomCode;
    room.status = 'CLOSED';
    room.gameState = null;
    room.seats = [];
    room.spectators = [];
    if (room.ceremonyPendingUsers) {
      room.ceremonyPendingUsers.clear();
      room.ceremonyHoldUntil = 0;
    }
    this.roomRepo.updateRoomMetadata(
      room.roomId,
      'CLOSED',
      room.hostUserId,
      [],
      room.options,
    );
    this.persistenceRepo.deleteSnapshot(room.roomId);
    this.roomsById.delete(room.roomId);
    this.roomIdByCode.delete(closedCode);
    this.queue.clearRoom(room.roomId);
    this.onRoomDissolved?.(room.roomId, closedCode);
  }

  private scheduleEmptyDissolveIfNeeded(room: ActiveRoomRecord): void {
    if (this.disposed || room.status === 'CLOSED') return;
    if (countOnlineHumans(room) > 0) {
      this.cancelEmptyDissolveTimer(room.roomId);
      return;
    }
    if (this.emptyRoomTimers.has(room.roomId)) return;

    const graceMs =
      room.status === 'WAITING' ? this.emptyWaitingGraceMs : this.emptyPlayingGraceMs;
    const timer = setTimeout(() => {
      this.emptyRoomTimers.delete(room.roomId);
      if (this.disposed) return;
      const target = this.roomsById.get(room.roomId);
      if (!target || target.status === 'CLOSED') return;
      void this.queue.runExclusive(target.roomId, () => {
        if (target.status === 'CLOSED') return;
        if (countOnlineHumans(target) === 0) {
          this.dissolveRoomLocked(target);
        }
      });
    }, graceMs);
    this.emptyRoomTimers.set(room.roomId, timer);
  }

  /**
   * Enforce "one active room per user": removes the user from every other open room
   * (both in-memory and persisted in SQLite) and auto-dissolves any room left empty of humans.
   */
  async evictUserFromOtherRooms(
    userId: string,
    exceptRoomId?: string,
  ): Promise<RoomEvictionResult[]> {
    const candidateIds = new Set<string>();

    for (const room of this.roomsById.values()) {
      if (room.roomId === exceptRoomId || room.status === 'CLOSED') continue;
      if (
        room.seats.some((s) => s.userId === userId) ||
        room.spectators.some((sp) => sp.userId === userId)
      ) {
        candidateIds.add(room.roomId);
      }
    }

    for (const dbRoom of this.roomRepo.listOpenRooms()) {
      if (dbRoom.roomId === exceptRoomId || dbRoom.status === 'CLOSED') continue;
      if (dbRoom.seats.some((s) => s.userId === userId)) {
        candidateIds.add(dbRoom.roomId);
      }
    }

    const results: RoomEvictionResult[] = [];
    for (const oldRoomId of candidateIds) {
      const existing = this.getRoomById(oldRoomId);
      if (!existing || existing.status === 'CLOSED') continue;
      const oldCode = existing.roomCode;
      const nextState = await this.leaveRoom(userId, oldRoomId);
      results.push({
        roomId: oldRoomId,
        roomCode: oldCode,
        dissolved: nextState === null,
        roomState: nextState,
      });
    }
    return results;
  }

  /**
   * Pre-check whether a user can join target roomCode (used before evicting them from their old room
   * so a mistyped password or full room does not kick them out of their current room).
   */
  verifyJoinTarget(
    user: UserProfile,
    roomCode: string,
    asSpectator = false,
    roomPassword?: string,
  ): ActiveRoomRecord {
    const existing = this.getRoomByCode(roomCode);
    if (!existing || existing.status === 'CLOSED') {
      throw new PlatformError(ErrorCode.ROOM_NOT_FOUND, '房间不存在或已关闭', 404);
    }
    const seated = existing.seats.find((s) => s.userId === user.id);
    if (seated) return existing;

    const expectedHash =
      typeof existing.options.__passwordHash === 'string'
        ? existing.options.__passwordHash
        : null;
    if (expectedHash && existing.hostUserId !== user.id) {
      const supplied = roomPassword?.trim() ?? '';
      if (!supplied || hashRoomPassword(supplied) !== expectedHash) {
        throw new PlatformError(ErrorCode.INVALID_ROOM_PASSWORD, '房间进房口令错误', 403);
      }
    }

    if (!asSpectator && existing.status === 'WAITING') {
      const mod = this.getModule(existing.gameId);
      const bounds = this.resolveBounds(mod, existing.enabledDlcs);
      if (existing.seats.length >= bounds.maxPlayers) {
        throw new PlatformError(ErrorCode.ROOM_FULL, '房间人数已满', 409);
      }
    }
    return existing;
  }

  private resolveBounds(mod: IGameModule, enabledDlcs: readonly string[]): {
    minPlayers: number;
    maxPlayers: number;
  } {
    if (mod.resolvePlayerBounds) {
      return mod.resolvePlayerBounds(enabledDlcs);
    }
    return {
      minPlayers: mod.metadata.minPlayers,
      maxPlayers: mod.metadata.maxPlayers,
    };
  }

  private normalizeAndValidateDlcs(mod: IGameModule, rawDlcs: readonly string[]): string[] {
    const unique = Array.from(new Set(rawDlcs));
    const allowedMap = new Map(mod.metadata.availableDlcs.map((d) => [d.dlcId, d]));
    for (const dlcId of unique) {
      if (!allowedMap.has(dlcId)) {
        throw new PlatformError(
          ErrorCode.INVALID_DLC_CONFIG,
          `游戏 ${mod.metadata.name} 不支持扩展模块: ${dlcId}`,
          400,
        );
      }
    }
    for (const dlcId of unique) {
      const def = allowedMap.get(dlcId)!;
      if (def.mutuallyExclusiveWith) {
        for (const conflict of def.mutuallyExclusiveWith) {
          if (unique.includes(conflict)) {
            throw new PlatformError(
              ErrorCode.INVALID_DLC_CONFIG,
              `扩展模块 ${dlcId} 与 ${conflict} 不能同时启用`,
              400,
            );
          }
        }
      }
    }
    if (mod.validateDlcSelection) {
      const check = mod.validateDlcSelection(unique);
      if (!check.valid) {
        throw new PlatformError(
          ErrorCode.INVALID_DLC_CONFIG,
          check.errorMessage ?? '扩展模块配置不合法',
          400,
        );
      }
    }
    return unique;
  }

  private toRoomState(room: ActiveRoomRecord): RoomState {
    const mod = this.registry.get(room.gameId)!;
    const bounds = this.resolveBounds(mod, room.enabledDlcs);
    const hostSeat = room.seats.find((s) => s.userId === room.hostUserId);
    return {
      roomId: room.roomId,
      roomCode: room.roomCode,
      gameId: room.gameId,
      gameName: mod.metadata.name,
      hostUserId: room.hostUserId,
      hostNickname: hostSeat?.nickname ?? '房主',
      hasPassword: typeof room.options.__passwordHash === 'string',
      status: room.status,
      enabledDlcs: [...room.enabledDlcs],
      minPlayers: bounds.minPlayers,
      maxPlayers: bounds.maxPlayers,
      options: publicRoomOptions(room.options),
      seats: [...room.seats].sort((a, b) => a.seatIndex - b.seatIndex),
      spectators: [...room.spectators],
      createdAt: room.createdAt,
    };
  }

  private restoreFromDbRecord(dbRoom: ReturnType<RoomRepository['findById']>): ActiveRoomRecord | null {
    if (!dbRoom || dbRoom.status === 'CLOSED') return null;
    const existing = this.roomsById.get(dbRoom.roomId);
    if (existing) return existing;

    let gameState: BaseGameState | null = null;
    if (dbRoom.status === 'PLAYING' || dbRoom.status === 'FINISHED') {
      const snap = this.persistenceRepo.getSnapshot(dbRoom.roomId);
      if (snap) {
        gameState = snap.fullState as BaseGameState;
      }
    }

    const enabledDlcs = Array.isArray(dbRoom.options?.enabledDlcs)
      ? (dbRoom.options.enabledDlcs as string[])
      : [];

    const restored: ActiveRoomRecord = {
      roomId: dbRoom.roomId,
      roomCode: dbRoom.roomCode,
      gameId: dbRoom.gameId,
      hostUserId: dbRoom.hostUserId,
      status: dbRoom.status,
      enabledDlcs,
      options: dbRoom.options,
      seats: dbRoom.seats.map((s) => ({
        ...s,
        online: Boolean(s.isBot || s.userId.startsWith('bot_')),
      })),
      spectators: [],
      createdAt: dbRoom.createdAt,
      gameState,
    };
    this.roomsById.set(restored.roomId, restored);
    this.roomIdByCode.set(restored.roomCode, restored.roomId);
    return restored;
  }

  getRoomById(roomId: string): ActiveRoomRecord | null {
    const mem = this.roomsById.get(roomId);
    if (mem) return mem;
    return this.restoreFromDbRecord(this.roomRepo.findById(roomId));
  }

  getRoomByCode(roomCode: string): ActiveRoomRecord | null {
    const upper = roomCode.trim().toUpperCase();
    const id = this.roomIdByCode.get(upper);
    if (id && this.roomsById.has(id)) {
      return this.roomsById.get(id)!;
    }
    return this.restoreFromDbRecord(this.roomRepo.findByCode(upper));
  }

  findUserActiveRoomCode(userId: string): string | undefined {
    for (const room of this.roomsById.values()) {
      if (room.status !== 'WAITING' && room.status !== 'PLAYING') continue;
      if (
        room.seats.some((s) => s.userId === userId && s.online) ||
        room.spectators.some((sp) => sp.userId === userId && sp.online)
      ) {
        return room.roomCode;
      }
    }
    return undefined;
  }

  getModule(gameId: string): IGameModule {
    const mod = this.registry.get(gameId);
    if (!mod) {
      throw new PlatformError(ErrorCode.UNKNOWN_GAME, `未找到桌游模块: ${gameId}`, 404);
    }
    return mod;
  }

  listOpenRooms(): RoomSummary[] {
    const dbRooms = this.roomRepo.listOpenRooms();
    return dbRooms
      .map((r): RoomSummary | null => {
        const mod = this.registry.get(r.gameId);
        if (!mod) return null;
        const active = this.roomsById.get(r.roomId);
        const seats = active ? active.seats : r.seats;
        const status = active ? active.status : r.status;
        if (status === 'CLOSED') return null;
        // Auto-prune ghost rooms that have zero human seats left
        const humanSeats = seats.filter((s) => isHumanSeat(s));
        if (humanSeats.length === 0) {
          this.roomRepo.updateRoomMetadata(r.roomId, 'CLOSED', r.hostUserId, [], r.options);
          this.persistenceRepo.deleteSnapshot(r.roomId);
          this.roomsById.delete(r.roomId);
          this.roomIdByCode.delete(r.roomCode);
          return null;
        }
        const hostUserId = active ? active.hostUserId : r.hostUserId;
        const options = active ? active.options : r.options;
        const enabledDlcs = active
          ? active.enabledDlcs
          : Array.isArray(r.options?.enabledDlcs)
            ? (r.options.enabledDlcs as string[])
            : [];
        const bounds = this.resolveBounds(mod, enabledDlcs);
        const hostSeat = seats.find((s) => s.userId === hostUserId);
        return {
          roomId: r.roomId,
          roomCode: r.roomCode,
          gameId: r.gameId,
          gameName: mod.metadata.name,
          hostUserId,
          hostNickname: hostSeat?.nickname ?? '房主',
          hasPassword: typeof options?.__passwordHash === 'string',
          status,
          enabledDlcs,
          playerCount: seats.length,
          minPlayers: bounds.minPlayers,
          maxPlayers: bounds.maxPlayers,
          createdAt: r.createdAt,
        } satisfies RoomSummary;
      })
      .filter((x): x is RoomSummary => x !== null);
  }

  createRoom(
    host: UserProfile,
    gameId: string,
    options: Record<string, unknown> = {},
    rawEnabledDlcs: readonly string[] = [],
    roomPassword?: string,
  ): RoomState {
    const mod = this.registry.get(gameId);
    if (!mod) {
      throw new PlatformError(ErrorCode.UNKNOWN_GAME, `不支持的游戏类型: ${gameId}`, 400);
    }
    if (this.roomRepo.countActiveRooms() >= this.config.maxActiveRooms) {
      throw new PlatformError(ErrorCode.ROOM_LIMIT_REACHED, '当前服务器活跃房间已达上限', 429);
    }

    const enabledDlcs = this.normalizeAndValidateDlcs(mod, rawEnabledDlcs);
    const mergedOptions: Record<string, unknown> = { ...publicRoomOptions(options), enabledDlcs };
    if (roomPassword && roomPassword.trim().length > 0) {
      mergedOptions.__passwordHash = hashRoomPassword(roomPassword.trim());
    }

    let roomCode = generateRoomCode();
    while (this.roomRepo.findByCode(roomCode)) {
      roomCode = generateRoomCode();
    }

    const roomId = `rm_${crypto.randomUUID()}`;
    const createdAt = new Date().toISOString();
    const initialSeats: RoomSeat[] = [
      {
        seatIndex: 0,
        userId: host.id,
        nickname: host.nickname,
        avatar: resolveUserAvatar(host.avatar, host.id),
        ready: true,
        online: false,
      },
    ];

    const record: ActiveRoomRecord = {
      roomId,
      roomCode,
      gameId,
      hostUserId: host.id,
      status: 'WAITING',
      enabledDlcs,
      options: mergedOptions,
      seats: initialSeats,
      spectators: [],
      createdAt,
      gameState: null,
    };

    this.roomRepo.create({
      roomId,
      roomCode,
      gameId,
      hostUserId: host.id,
      status: 'WAITING',
      options: mergedOptions,
      seats: initialSeats,
      createdAt,
    });
    this.roomsById.set(roomId, record);
    this.roomIdByCode.set(roomCode, roomId);
    this.scheduleEmptyDissolveIfNeeded(record);
    return this.toRoomState(record);
  }

  async configureRoom(
    userId: string,
    roomId: string,
    rawEnabledDlcs: readonly string[],
    optionsUpdate?: Record<string, unknown>,
    roomPassword?: string,
  ): Promise<RoomState> {
    const room = this.getRoomById(roomId);
    if (!room) throw new PlatformError(ErrorCode.ROOM_NOT_FOUND, '房间不存在', 404);

    return this.queue.runExclusive(roomId, () => {
      if (room.status !== 'WAITING') {
        throw new PlatformError(ErrorCode.ROOM_ALREADY_STARTED, '对局已开始，无法调整扩展配置', 409);
      }
      if (room.hostUserId !== userId) {
        throw new PlatformError(ErrorCode.NOT_HOST, '只有房主可以开关 DLC 扩展模块', 403);
      }
      const mod = this.getModule(room.gameId);
      const nextDlcs = this.normalizeAndValidateDlcs(mod, rawEnabledDlcs);
      const nextBounds = this.resolveBounds(mod, nextDlcs);
      if (room.seats.length > nextBounds.maxPlayers) {
        throw new PlatformError(
          ErrorCode.INVALID_DLC_CONFIG,
          `当前房间已有 ${room.seats.length} 名玩家，无法关闭扩展将人数上限降至 ${nextBounds.maxPlayers} 人`,
          400,
        );
      }

      const prevKey = [...room.enabledDlcs].sort().join(',');
      const nextKey = [...nextDlcs].sort().join(',');
      room.enabledDlcs = nextDlcs;
      const nextOptions: Record<string, unknown> = {
        ...room.options,
        ...(optionsUpdate ? publicRoomOptions(optionsUpdate) : {}),
        enabledDlcs: nextDlcs,
      };
      if (roomPassword !== undefined) {
        if (roomPassword.trim().length > 0) {
          nextOptions.__passwordHash = hashRoomPassword(roomPassword.trim());
        } else {
          delete nextOptions.__passwordHash;
        }
      }
      room.options = nextOptions;

      if (prevKey !== nextKey) {
        for (const seat of room.seats) {
          if (seat.userId !== room.hostUserId && !seat.isBot && !seat.userId.startsWith('bot_')) {
            seat.ready = false;
          }
        }
      }

      this.roomRepo.updateRoomMetadata(
        room.roomId,
        room.status,
        room.hostUserId,
        room.seats,
        room.options,
      );
      return this.toRoomState(room);
    });
  }

  async joinRoom(
    user: UserProfile,
    roomCode: string,
    asSpectator = false,
    roomPassword?: string,
  ): Promise<{ room: RoomState; record: ActiveRoomRecord }> {
    const existing = this.getRoomByCode(roomCode);
    if (!existing || existing.status === 'CLOSED') {
      throw new PlatformError(ErrorCode.ROOM_NOT_FOUND, '房间不存在或已关闭', 404);
    }

    return this.queue.runExclusive(existing.roomId, () => {
      const mod = this.getModule(existing.gameId);
      this.cancelEmptyDissolveTimer(existing.roomId);
      const seated = existing.seats.find((s) => s.userId === user.id);

      if (seated) {
        seated.online = true;
        seated.nickname = user.nickname;
        seated.avatar = resolveUserAvatar(user.avatar, user.id);
        this.roomRepo.updateRoomMetadata(
          existing.roomId,
          existing.status,
          existing.hostUserId,
          existing.seats,
        );
        return { room: this.toRoomState(existing), record: existing };
      }

      const expectedHash =
        typeof existing.options.__passwordHash === 'string'
          ? existing.options.__passwordHash
          : null;
      if (expectedHash && existing.hostUserId !== user.id) {
        const supplied = roomPassword?.trim() ?? '';
        if (!supplied || hashRoomPassword(supplied) !== expectedHash) {
          throw new PlatformError(ErrorCode.INVALID_ROOM_PASSWORD, '房间进房口令错误', 403);
        }
      }

      if (!asSpectator && existing.status === 'WAITING') {
        const bounds = this.resolveBounds(mod, existing.enabledDlcs);
        if (existing.seats.length >= bounds.maxPlayers) {
          throw new PlatformError(ErrorCode.ROOM_FULL, '房间人数已满', 409);
        }
        const usedIndices = new Set(existing.seats.map((s) => s.seatIndex));
        let freeIdx = 0;
        while (usedIndices.has(freeIdx)) {
          freeIdx += 1;
        }
        existing.seats.push({
          seatIndex: freeIdx,
          userId: user.id,
          nickname: user.nickname,
          avatar: resolveUserAvatar(user.avatar, user.id),
          ready: false,
          online: true,
        });
        this.roomRepo.updateRoomMetadata(
          existing.roomId,
          existing.status,
          existing.hostUserId,
          existing.seats,
        );
        return { room: this.toRoomState(existing), record: existing };
      }

      // Join as spectator
      const spec = existing.spectators.find((s) => s.userId === user.id);
      if (spec) {
        spec.online = true;
      } else {
        existing.spectators.push({
          userId: user.id,
          nickname: user.nickname,
          avatar: resolveUserAvatar(user.avatar, user.id),
          online: true,
        });
      }
      return { room: this.toRoomState(existing), record: existing };
    });
  }

  async closeRoom(
    actor: UserProfile,
    roomId: string,
    reopen = false,
  ): Promise<{
    closedRoomId: string;
    closedRoomCode: string;
    gameId: string;
    reopenedRoom?: RoomState;
  }> {
    const room = this.getRoomById(roomId);
    if (!room || room.status === 'CLOSED') {
      throw new PlatformError(ErrorCode.ROOM_NOT_FOUND, '房间不存在或已关闭', 404);
    }

    return this.queue.runExclusive(roomId, () => {
      if (room.status === 'CLOSED') {
        throw new PlatformError(ErrorCode.ROOM_NOT_FOUND, '房间已关闭', 404);
      }
      if (room.hostUserId !== actor.id) {
        throw new PlatformError(ErrorCode.NOT_HOST, '只有房主可以关闭并清退房间', 403);
      }

      const closedRoomCode = room.roomCode;
      const savedGameId = room.gameId;
      const savedDlcs = [...room.enabledDlcs];
      const savedPublicOptions = publicRoomOptions(room.options);
      const savedPasswordHash =
        typeof room.options.__passwordHash === 'string'
          ? room.options.__passwordHash
          : undefined;

      room.status = 'CLOSED';
      room.gameState = null;
      room.seats = [];
      room.spectators = [];
      if (room.ceremonyPendingUsers) {
        room.ceremonyPendingUsers.clear();
        room.ceremonyHoldUntil = 0;
      }

      this.roomRepo.updateRoomMetadata(
        room.roomId,
        'CLOSED',
        room.hostUserId,
        [],
        room.options,
      );
      this.persistenceRepo.deleteSnapshot(room.roomId);
      this.roomsById.delete(room.roomId);
      this.roomIdByCode.delete(closedRoomCode);
      this.queue.clearRoom(room.roomId);

      let reopenedRoom: RoomState | undefined;
      if (reopen) {
        reopenedRoom = this.createRoom(actor, savedGameId, savedPublicOptions, savedDlcs);
        if (savedPasswordHash) {
          const newRec = this.roomsById.get(reopenedRoom.roomId);
          if (newRec) {
            newRec.options.__passwordHash = savedPasswordHash;
            this.roomRepo.updateRoomMetadata(
              newRec.roomId,
              newRec.status,
              newRec.hostUserId,
              newRec.seats,
              newRec.options,
            );
            reopenedRoom = this.toRoomState(newRec);
          }
        }
      }

      return {
        closedRoomId: roomId,
        closedRoomCode,
        gameId: savedGameId,
        reopenedRoom,
      };
    });
  }

  async leaveRoom(userId: string, roomId: string): Promise<RoomState | null> {
    const room = this.getRoomById(roomId);
    if (!room || room.status === 'CLOSED') return null;

    return this.queue.runExclusive(roomId, () => {
      if (room.status === 'CLOSED') return null;

      const specIdx = room.spectators.findIndex((s) => s.userId === userId);
      if (specIdx !== -1) {
        room.spectators.splice(specIdx, 1);
      }

      if (room.status === 'WAITING') {
        const seatIdx = room.seats.findIndex((s) => s.userId === userId);
        if (seatIdx !== -1) {
          room.seats.splice(seatIdx, 1);
        }
        const humanSeats = room.seats.filter((s) => isHumanSeat(s));
        if (humanSeats.length === 0 && room.spectators.length === 0) {
          this.dissolveRoomLocked(room);
          return null;
        }
        if (room.hostUserId === userId && humanSeats.length > 0) {
          const sorted = [...humanSeats].sort((a, b) => a.seatIndex - b.seatIndex);
          room.hostUserId = sorted[0].userId;
          sorted[0].ready = true;
        }
        this.roomRepo.updateRoomMetadata(
          room.roomId,
          room.status,
          room.hostUserId,
          room.seats,
          room.options,
        );
      } else {
        // PLAYING or FINISHED: mark user offline/left and dissolve immediately if zero humans remain
        const seat = room.seats.find((s) => s.userId === userId);
        if (seat && isHumanSeat(seat)) {
          seat.online = false;
        }
        if (room.ceremonyPendingUsers) {
          room.ceremonyPendingUsers.delete(userId);
          if (room.ceremonyPendingUsers.size === 0) {
            room.ceremonyHoldUntil = 0;
          }
        }
        if (countOnlineHumans(room) === 0) {
          this.dissolveRoomLocked(room);
          return null;
        }
        if (room.hostUserId === userId) {
          const nextOnlineHuman = room.seats
            .filter((s) => isHumanSeat(s) && s.online)
            .sort((a, b) => a.seatIndex - b.seatIndex)[0];
          if (nextOnlineHuman) {
            room.hostUserId = nextOnlineHuman.userId;
          }
        }
        this.roomRepo.updateRoomMetadata(
          room.roomId,
          room.status,
          room.hostUserId,
          room.seats,
          room.options,
        );
      }

      return this.toRoomState(room);
    });
  }

  async markOffline(userId: string, roomId: string): Promise<RoomState | null> {
    const room = this.getRoomById(roomId);
    if (!room || room.status === 'CLOSED') return null;

    return this.queue.runExclusive(roomId, () => {
      if (room.status === 'CLOSED') return null;
      const seat = room.seats.find((s) => s.userId === userId);
      if (seat && isHumanSeat(seat)) {
        seat.online = false;
      }
      if (room.ceremonyPendingUsers) {
        room.ceremonyPendingUsers.delete(userId);
        if (room.ceremonyPendingUsers.size === 0) {
          room.ceremonyHoldUntil = 0;
        }
      }
      const spec = room.spectators.find((s) => s.userId === userId);
      if (spec) {
        spec.online = false;
      }
      this.scheduleEmptyDissolveIfNeeded(room);
      return this.toRoomState(room);
    });
  }

  async addBotSeat(hostUserId: string, roomId: string): Promise<RoomState> {
    const room = this.getRoomById(roomId);
    if (!room) throw new PlatformError(ErrorCode.ROOM_NOT_FOUND, '房间不存在', 404);

    return this.queue.runExclusive(roomId, () => {
      if (room.status !== 'WAITING') {
        throw new PlatformError(ErrorCode.ROOM_ALREADY_STARTED, '对局已开始，无法添加陪练位', 409);
      }
      if (room.hostUserId !== hostUserId) {
        throw new PlatformError(ErrorCode.NOT_HOST, '只有房主可以添加陪练席位', 403);
      }
      const mod = this.getModule(room.gameId);
      const bounds = this.resolveBounds(mod, room.enabledDlcs);
      if (room.seats.length >= bounds.maxPlayers) {
        throw new PlatformError(ErrorCode.ROOM_FULL, `当前扩展上限为 ${bounds.maxPlayers} 人`, 409);
      }
      const usedIndices = new Set(room.seats.map((s) => s.seatIndex));
      let freeIdx = 0;
      while (usedIndices.has(freeIdx)) {
        freeIdx += 1;
      }
      const botCount = room.seats.filter((s) => s.isBot || s.userId.startsWith('bot_')).length;
      const persona = BOT_PERSONAS[botCount % BOT_PERSONAS.length];
      room.seats.push({
        seatIndex: freeIdx,
        userId: `bot_${crypto.randomBytes(4).toString('hex')}`,
        nickname: persona.nickname,
        avatar: persona.avatar,
        ready: true,
        online: true,
        isBot: true,
      });
      this.roomRepo.updateRoomMetadata(room.roomId, room.status, room.hostUserId, room.seats);
      return this.toRoomState(room);
    });
  }

  async removeBotSeat(hostUserId: string, roomId: string): Promise<RoomState> {
    const room = this.getRoomById(roomId);
    if (!room) throw new PlatformError(ErrorCode.ROOM_NOT_FOUND, '房间不存在', 404);

    return this.queue.runExclusive(roomId, () => {
      if (room.status !== 'WAITING') {
        throw new PlatformError(ErrorCode.ROOM_ALREADY_STARTED, '对局已开始，无法移除陪练位', 409);
      }
      if (room.hostUserId !== hostUserId) {
        throw new PlatformError(ErrorCode.NOT_HOST, '只有房主可以移除陪练席位', 403);
      }
      for (let i = room.seats.length - 1; i >= 0; i -= 1) {
        if (room.seats[i].isBot || room.seats[i].userId.startsWith('bot_')) {
          room.seats.splice(i, 1);
          break;
        }
      }
      this.roomRepo.updateRoomMetadata(room.roomId, room.status, room.hostUserId, room.seats);
      return this.toRoomState(room);
    });
  }

  async setReady(userId: string, roomId: string, ready: boolean): Promise<RoomState> {
    const room = this.getRoomById(roomId);
    if (!room) throw new PlatformError(ErrorCode.ROOM_NOT_FOUND, '房间不存在', 404);

    return this.queue.runExclusive(roomId, () => {
      if (room.status !== 'WAITING') {
        throw new PlatformError(ErrorCode.ROOM_ALREADY_STARTED, '对局已开始，无法切换准备状态', 409);
      }
      const seat = room.seats.find((s) => s.userId === userId);
      if (!seat) {
        throw new PlatformError(ErrorCode.NOT_IN_ROOM, '你不在当前房间座位中', 403);
      }
      seat.ready = ready;
      this.roomRepo.updateRoomMetadata(room.roomId, room.status, room.hostUserId, room.seats);
      return this.toRoomState(room);
    });
  }

  async changeSeat(userId: string, roomId: string, targetSeatIndex: number): Promise<RoomState> {
    const room = this.getRoomById(roomId);
    if (!room) throw new PlatformError(ErrorCode.ROOM_NOT_FOUND, '房间不存在', 404);

    return this.queue.runExclusive(roomId, () => {
      if (room.status !== 'WAITING') {
        throw new PlatformError(ErrorCode.ROOM_ALREADY_STARTED, '对局已开始，无法更换座位', 409);
      }
      const mod = this.getModule(room.gameId);
      const bounds = this.resolveBounds(mod, room.enabledDlcs);
      if (targetSeatIndex < 0 || targetSeatIndex >= bounds.maxPlayers) {
        throw new PlatformError(ErrorCode.RULE_VIOLATION, '目标座位编号超出范围', 400);
      }
      const mySeat = room.seats.find((s) => s.userId === userId);
      if (!mySeat) {
        throw new PlatformError(ErrorCode.NOT_IN_ROOM, '你不在房间座位中', 403);
      }
      if (room.seats.some((s) => s.seatIndex === targetSeatIndex)) {
        throw new PlatformError(ErrorCode.SEAT_TAKEN, '该座位已有其他玩家', 409);
      }
      mySeat.seatIndex = targetSeatIndex;
      this.roomRepo.updateRoomMetadata(room.roomId, room.status, room.hostUserId, room.seats);
      return this.toRoomState(room);
    });
  }

  async startGame(
    userId: string,
    roomId: string,
    seedOverride?: number,
  ): Promise<{ room: RoomState; record: ActiveRoomRecord }> {
    const room = this.getRoomById(roomId);
    if (!room) throw new PlatformError(ErrorCode.ROOM_NOT_FOUND, '房间不存在', 404);

    return this.queue.runExclusive(roomId, () => {
      if (room.status !== 'WAITING') {
        throw new PlatformError(ErrorCode.ROOM_ALREADY_STARTED, '房间对局已经启动', 409);
      }
      if (room.hostUserId !== userId) {
        throw new PlatformError(ErrorCode.NOT_HOST, '只有房主可以开始游戏', 403);
      }
      const mod = this.getModule(room.gameId);
      const bounds = this.resolveBounds(mod, room.enabledDlcs);
      if (
        room.seats.length < bounds.minPlayers ||
        room.seats.length > bounds.maxPlayers
      ) {
        throw new PlatformError(
          ErrorCode.INVALID_PLAYER_COUNT,
          `${mod.metadata.name} 需要 ${bounds.minPlayers} 至 ${bounds.maxPlayers} 名玩家`,
          400,
        );
      }
      const unready = room.seats.filter((s) => s.userId !== room.hostUserId && !s.ready);
      if (unready.length > 0) {
        throw new PlatformError(ErrorCode.PLAYERS_NOT_READY, '仍有玩家未准备', 400);
      }

      const sortedSeats = [...room.seats].sort((a, b) => a.seatIndex - b.seatIndex);
      const seed = seedOverride ?? crypto.randomInt(1, 0x7fffffff);
      const rng = new DeterministicRNG(seed);
      const setupPlayers = sortedSeats.map((s, idx) => ({
        id: s.userId,
        name: s.nickname,
        seatIndex: idx,
      }));

      const initialState = mod.setupGame(
        setupPlayers,
        { ...room.options, enabledDlcs: room.enabledDlcs },
        rng,
      );
      room.status = 'PLAYING';
      room.gameState = initialState;

      if (this.config.loggerLevel !== 'silent') {
        const humanIds = sortedSeats
          .filter((s) => !s.isBot && !s.userId.startsWith('bot_'))
          .map((s) => s.userId);
        if (humanIds.length > 0) {
          room.ceremonyPendingUsers = new Set(humanIds);
          room.ceremonyHoldUntil = Date.now() + 90_000;
        }
      }

      this.persistenceRepo.saveInitialGameState(
        room.roomId,
        room.hostUserId,
        sortedSeats,
        initialState,
        new Date().toISOString(),
      );

      return { room: this.toRoomState(room), record: room };
    });
  }

  markCeremonyDone(userId: string, roomId: string): ActiveRoomRecord | undefined {
    const room = this.getRoomById(roomId);
    if (!room) return undefined;
    if (room.ceremonyPendingUsers) {
      room.ceremonyPendingUsers.delete(userId);
      if (room.ceremonyPendingUsers.size === 0) {
        room.ceremonyHoldUntil = 0;
      }
    }
    return room;
  }

  async executeGameCommand(
    actorUserId: string,
    envelope: GameCommandEnvelope,
  ): Promise<{
    ack: CommandAck;
    record?: ActiveRoomRecord;
    roomState?: RoomState;
    events?: unknown[];
  }> {
    const room = this.getRoomById(envelope.roomId);
    if (!room) {
      return {
        ack: {
          ok: false,
          commandId: envelope.commandId,
          errorCode: ErrorCode.ROOM_NOT_FOUND,
          errorMessage: '房间不存在',
        },
      };
    }

    let sideResult: {
      record?: ActiveRoomRecord;
      roomState?: RoomState;
      events?: unknown[];
    } = {};

    const ack = await this.queue.runCommand(room.roomId, envelope.commandId, () => {
      if (room.status !== 'PLAYING' || !room.gameState) {
        return {
          ok: false,
          commandId: envelope.commandId,
          errorCode: ErrorCode.ROOM_NOT_PLAYING,
          errorMessage: '当前房间未处于进行中对局',
        };
      }

      const mod = this.getModule(room.gameId);

      // Gate 1: Zod command schema validation
      const parsedCmd = mod.commandSchema.safeParse(envelope.command);
      if (!parsedCmd.success) {
        return {
          ok: false,
          commandId: envelope.commandId,
          errorCode: ErrorCode.INVALID_SCHEMA,
          errorMessage: parsedCmd.error.issues.map((i) => i.message).join('; '),
        };
      }

      // Gate 2: Session ownership & spectator check
      const isSeated = room.seats.some((s) => s.userId === actorUserId);
      if (!isSeated) {
        const isSpec = room.spectators.some((s) => s.userId === actorUserId);
        return {
          ok: false,
          commandId: envelope.commandId,
          errorCode: isSpec ? ErrorCode.SPECTATOR_FORBIDDEN : ErrorCode.NOT_IN_ROOM,
          errorMessage: isSpec ? '观战者不能执行游戏操作' : '你不属于当前牌局玩家',
        };
      }

      // Gate 3: Sequence & expectedActors check
      if (envelope.expectedSeq !== room.gameState.seq) {
        return {
          ok: false,
          commandId: envelope.commandId,
          errorCode: ErrorCode.SEQ_MISMATCH,
          errorMessage: `状态版本号已过期（预期 ${room.gameState.seq}，收到 ${envelope.expectedSeq}）`,
        };
      }

      if (!room.gameState.pendingInteraction.expectedActors.includes(actorUserId)) {
        return {
          ok: false,
          commandId: envelope.commandId,
          errorCode: ErrorCode.NOT_YOUR_TURN,
          errorMessage: '当前未轮到你行动或响应',
        };
      }

      // Gate 4: Game module rule validation
      const check = mod.validateCommand(room.gameState, actorUserId, parsedCmd.data);
      if (!check.valid) {
        return {
          ok: false,
          commandId: envelope.commandId,
          errorCode: check.errorCode ?? ErrorCode.RULE_VIOLATION,
          errorMessage: check.errorMessage ?? '操作不符合游戏规则',
        };
      }

      // Pure state transition + deterministic RNG continuation
      const rng = new DeterministicRNG(room.gameState.rngSeed, room.gameState.rngCursor);
      const { nextState, events } = mod.applyCommand(
        room.gameState,
        actorUserId,
        parsedCmd.data,
        rng,
      );
      nextState.rngCursor = rng.getCursor();

      const matchSummary = mod.extractMatchResult ? mod.extractMatchResult(nextState) : null;
      const nowIso = new Date().toISOString();

      this.persistenceRepo.saveStepTransaction({
        roomId: room.roomId,
        seq: nextState.seq,
        actorId: actorUserId,
        commandId: envelope.commandId,
        command: parsedCmd.data,
        events,
        nextState,
        matchSummary,
        matchResultId: matchSummary ? `mr_${crypto.randomUUID()}` : null,
        nowIso,
      });

      room.gameState = nextState;
      if (matchSummary) {
        room.status = 'FINISHED';
      }

      sideResult = {
        record: room,
        roomState: this.toRoomState(room),
        events,
      };

      return {
        ok: true,
        commandId: envelope.commandId,
        seq: nextState.seq,
      };
    });

    return { ack, ...sideResult };
  }

  getRoomSnapshotState(roomId: string): RoomState | null {
    const room = this.getRoomById(roomId);
    return room ? this.toRoomState(room) : null;
  }
}
