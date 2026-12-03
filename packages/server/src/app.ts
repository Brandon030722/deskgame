import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import Fastify, { type FastifyInstance } from 'fastify';
import type { Server as SocketIOServer } from 'socket.io';
import type { DatabaseSync } from 'node:sqlite';
import {
  CreateRoomRequestSchema,
  ErrorCode,
  LoginRequestSchema,
  QuickPassportRequestSchema,
  RegisterRequestSchema,
  UpdateProfileRequestSchema,
  UpdateRoomConfigRequestSchema,
  type UserProfile,
} from '@deskgame/shared';
import { AuthError, AuthService } from './auth/service.js';
import { loadConfig, type AppConfig } from './config/env.js';
import {
  GamePersistenceRepository,
  RoomRepository,
  UserRepository,
  openDatabase,
} from './db/index.js';
import { GameRegistry, RoomExecutionQueue } from './engine/index.js';
import { avalonModule } from './games/avalon/index.js';
import { catanModule } from './games/catan/index.js';
import { fengshengModule } from './games/fengsheng/index.js';
import { lifeboatModule } from './games/lifeboat/index.js';
import { splendorModule } from './games/splendor/index.js';
import { unoModule } from './games/uno/index.js';
import { PresenceService } from './platform/presence-service.js';
import { PlatformError, RoomManager } from './platform/room-manager.js';
import { attachSocketGateway } from './platform/socket-gateway.js';

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

export function createDefaultRegistry(): GameRegistry {
  const registry = new GameRegistry();
  registry.register(splendorModule);
  registry.register(lifeboatModule);
  registry.register(avalonModule);
  registry.register(unoModule);
  registry.register(catanModule);
  registry.register(fengshengModule);
  return registry;
}

export interface BuiltApp {
  fastify: FastifyInstance;
  io: SocketIOServer;
  config: AppConfig;
  db: DatabaseSync;
  registry: GameRegistry;
  authService: AuthService;
  roomManager: RoomManager;
  close: () => Promise<void>;
}

export async function buildApp(configOverrides: Partial<AppConfig> = {}): Promise<BuiltApp> {
  const config = loadConfig(configOverrides);
  const db = openDatabase(config.sqlitePath);
  const registry = createDefaultRegistry();

  const userRepo = new UserRepository(db);
  const roomRepo = new RoomRepository(db);
  const persistenceRepo = new GamePersistenceRepository(db);
  const queue = new RoomExecutionQueue();

  const authService = new AuthService(userRepo, config);
  const roomManager = new RoomManager(registry, roomRepo, persistenceRepo, queue, config);
  const presenceService = new PresenceService(roomManager, config.loggerLevel === 'silent');

  const fastify = Fastify({
    logger: { level: config.loggerLevel },
  });

  await fastify.register(cors, { origin: config.corsOrigin, credentials: true });
  await fastify.register(rateLimit, {
    max: config.rateLimitMax,
    timeWindow: '1 minute',
  });

  const requireUser = (authHeader: string | undefined): UserProfile => {
    if (!authHeader?.startsWith('Bearer ')) {
      throw new AuthError(ErrorCode.UNAUTHORIZED, '请先登录', 401);
    }
    const token = authHeader.slice('Bearer '.length).trim();
    const user = authService.authenticateToken(token);
    if (!user) {
      throw new AuthError(ErrorCode.UNAUTHORIZED, '登录凭证无效或已过期', 401);
    }
    return user;
  };

  fastify.setErrorHandler((err, _req, reply) => {
    if (err instanceof AuthError || err instanceof PlatformError) {
      return reply.status(err.statusCode).send({
        ok: false,
        errorCode: err.code,
        errorMessage: err.message,
      });
    }
    fastify.log.error(err);
    return reply.status(500).send({
      ok: false,
      errorCode: ErrorCode.INTERNAL_ERROR,
      errorMessage: '服务器内部错误',
    });
  });

  fastify.get('/api/health', async () => ({
    ok: true,
    games: registry.listCatalog().map((g) => g.gameId),
  }));

  fastify.post('/api/auth/register', async (req, reply) => {
    const parsed = RegisterRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({
        ok: false,
        errorCode: ErrorCode.INVALID_SCHEMA,
        errorMessage: parsed.error.issues.map((i) => i.message).join('; '),
      });
    }
    const result = authService.register(parsed.data);
    return reply.status(201).send({ ok: true, ...result });
  });

  fastify.post('/api/auth/passport', async (req, reply) => {
    const parsed = QuickPassportRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({
        ok: false,
        errorCode: ErrorCode.INVALID_SCHEMA,
        errorMessage: parsed.error.issues.map((i) => i.message).join('; '),
      });
    }
    let existingUser: UserProfile | null = null;
    if (req.headers.authorization?.startsWith('Bearer ')) {
      existingUser = authService.authenticateToken(
        req.headers.authorization.slice('Bearer '.length).trim(),
      );
    }
    const result = authService.issueQuickPassport(parsed.data, existingUser);
    return reply.status(existingUser ? 200 : 201).send({ ok: true, ...result });
  });

  fastify.patch('/api/auth/profile', async (req, reply) => {
    const user = requireUser(req.headers.authorization);
    const parsed = UpdateProfileRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({
        ok: false,
        errorCode: ErrorCode.INVALID_SCHEMA,
        errorMessage: parsed.error.issues.map((i) => i.message).join('; '),
      });
    }
    const result = authService.updateProfile(user.id, parsed.data);
    presenceService.updateUserProfile(result.user);
    return { ok: true, ...result };
  });

  fastify.post('/api/auth/login', async (req, reply) => {
    const parsed = LoginRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({
        ok: false,
        errorCode: ErrorCode.INVALID_SCHEMA,
        errorMessage: '请输入用户名与密码',
      });
    }
    const result = authService.login(parsed.data);
    return reply.send({ ok: true, ...result });
  });

  fastify.get('/api/auth/me', async (req) => {
    const user = requireUser(req.headers.authorization);
    return { ok: true, user };
  });

  fastify.get('/api/games', async () => ({
    ok: true,
    games: registry.listCatalog(),
  }));

  fastify.get('/api/presence', async (req) => {
    const query = (req.query ?? {}) as { visitorId?: string; refresh?: string };
    let authedUser: UserProfile | null = null;
    if (req.headers.authorization?.startsWith('Bearer ')) {
      authedUser = authService.authenticateToken(
        req.headers.authorization.slice('Bearer '.length).trim(),
      );
    }
    if (!authedUser && typeof query.visitorId === 'string' && query.visitorId.trim()) {
      presenceService.touchGuestVisitor(query.visitorId);
    }
    const presence = await presenceService.buildSnapshot(query.refresh === '1');
    return { ok: true, presence };
  });

  fastify.get('/api/rooms', async (req) => {
    requireUser(req.headers.authorization);
    return { ok: true, rooms: roomManager.listOpenRooms() };
  });

  fastify.post('/api/rooms', async (req, reply) => {
    const user = requireUser(req.headers.authorization);
    const parsed = CreateRoomRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({
        ok: false,
        errorCode: ErrorCode.INVALID_SCHEMA,
        errorMessage: parsed.error.issues.map((i) => i.message).join('; '),
      });
    }
    // Enforce single room per user: auto-leave any previous room (and dissolve if empty)
    const evictions = await roomManager.evictUserFromOtherRooms(user.id);
    for (const ev of evictions) {
      const sockets = await gateway.io.in(ev.roomId).fetchSockets();
      for (const s of sockets) {
        const sData = s.data as { user?: { id?: string }; joinedRoomIds?: Set<string> };
        if (sData.user?.id === user.id) {
          sData.joinedRoomIds?.delete(ev.roomId);
          await s.leave(ev.roomId);
        }
      }
      if (ev.roomState) {
        gateway.io.to(ev.roomId).emit('room:state', ev.roomState);
      }
    }

    const room = roomManager.createRoom(
      user,
      parsed.data.gameId,
      parsed.data.options,
      parsed.data.enabledDlcs,
      parsed.data.roomPassword,
    );
    return reply.status(201).send({ ok: true, room });
  });

  fastify.patch('/api/rooms/:roomId/config', async (req, reply) => {
    const user = requireUser(req.headers.authorization);
    const { roomId } = req.params as { roomId: string };
    const parsed = UpdateRoomConfigRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({
        ok: false,
        errorCode: ErrorCode.INVALID_SCHEMA,
        errorMessage: parsed.error.issues.map((i) => i.message).join('; '),
      });
    }
    const room = await roomManager.configureRoom(
      user.id,
      roomId,
      parsed.data.enabledDlcs,
      parsed.data.options,
      parsed.data.roomPassword,
    );
    gateway.io.to(room.roomId).emit('room:state', room);
    return { ok: true, room };
  });

  fastify.get('/api/rooms/:roomCode', async (req, reply) => {
    requireUser(req.headers.authorization);
    const { roomCode } = req.params as { roomCode: string };
    const record = roomManager.getRoomByCode(roomCode);
    if (!record || record.status === 'CLOSED') {
      return reply.status(404).send({
        ok: false,
        errorCode: ErrorCode.ROOM_NOT_FOUND,
        errorMessage: '房间不存在或已关闭',
      });
    }
    return { ok: true, room: roomManager.getRoomSnapshotState(record.roomId) };
  });

  fastify.get('/api/matches', async (req) => {
    requireUser(req.headers.authorization);
    return { ok: true, matches: persistenceRepo.listMatchResults() };
  });

  fastify.get('/api/matches/:roomId', async (req, reply) => {
    requireUser(req.headers.authorization);
    const { roomId } = req.params as { roomId: string };
    const summary = persistenceRepo.getMatchResultByRoomId(roomId);
    if (!summary) {
      return reply.status(404).send({
        ok: false,
        errorCode: ErrorCode.ROOM_NOT_FOUND,
        errorMessage: '未找到该对局战绩',
      });
    }
    return { ok: true, summary };
  });

  // Production Static Hosting (when packages/web/dist/index.html is built)
  const serverDir = path.dirname(fileURLToPath(import.meta.url));
  const webDistDir = path.resolve(serverDir, '../../web/dist');
  const indexHtmlPath = path.join(webDistDir, 'index.html');
  if (fs.existsSync(indexHtmlPath)) {
    fastify.setNotFoundHandler((req, reply) => {
      const urlPath = (req.raw.url ?? '/').split('?')[0];
      if (urlPath.startsWith('/api/') || urlPath.startsWith('/socket.io/')) {
        return reply.status(404).send({
          ok: false,
          errorCode: ErrorCode.ROOM_NOT_FOUND,
          errorMessage: '接口不存在',
        });
      }
      const relative = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
      const candidate = path.resolve(webDistDir, relative);
      const isInsideDist =
        candidate === webDistDir || candidate.startsWith(`${webDistDir}${path.sep}`);
      const hasStaticFile =
        isInsideDist && fs.existsSync(candidate) && fs.statSync(candidate).isFile();

      if (urlPath.startsWith('/assets/') && !hasStaticFile) {
        return reply.status(404).send('Not Found');
      }

      const fileToServe = hasStaticFile ? candidate : indexHtmlPath;
      const ext = path.extname(fileToServe).toLowerCase();
      if (ext === '.html') {
        reply.header('Cache-Control', 'no-cache, no-store, must-revalidate');
      }
      reply.code(200).type(MIME_TYPES[ext] ?? 'application/octet-stream');
      return reply.send(fs.readFileSync(fileToServe));
    });
  }

  const gateway = attachSocketGateway(
    fastify.server,
    authService,
    roomManager,
    registry,
    fastify.log,
    config.botInitialDelayMs,
    presenceService,
  );

  const close = async (): Promise<void> => {
    roomManager.dispose();
    gateway.dispose();
    await new Promise<void>((resolve) => {
      gateway.io.close(() => resolve());
    });
    await fastify.close();
    db.close();
  };

  return { fastify, io: gateway.io, config, db, registry, authService, roomManager, close };
}
