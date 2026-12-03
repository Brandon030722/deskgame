import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { io as ioClient, type Socket } from 'socket.io-client';
import type {
  CommandAck,
  LifeboatPlayerView,
  RoomActionAck,
  SplendorPlayerView,
} from '@deskgame/shared';
import { buildApp, type BuiltApp } from '../app.js';

function connectSocket(baseUrl: string, token: string): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const sock = ioClient(baseUrl, {
      auth: { token },
      transports: ['websocket'],
      forceNew: true,
    });
    sock.on('connect', () => resolve(sock));
    sock.on('connect_error', (err) => reject(err));
  });
}

function emitWithAck<T>(socket: Socket, event: string, payload: unknown): Promise<T> {
  return new Promise((resolve) => {
    socket.emit(event, payload, (ack: T) => resolve(ack));
  });
}

function waitForView<T>(socket: Socket): Promise<{ roomId: string; view: T }> {
  return new Promise((resolve) => {
    socket.once('game:view_sync', (data: { roomId: string; view: T }) => resolve(data));
  });
}

describe('Platform E2E (Fastify + Socket.IO + SQLite)', () => {
  const cleanups: Array<() => Promise<void>> = [];

  afterEach(async () => {
    while (cleanups.length > 0) {
      const fn = cleanups.pop()!;
      await fn();
    }
  });

  async function registerUser(
    baseUrl: string,
    username: string,
    nickname: string,
    inviteCode = 'secret-crew',
  ): Promise<{ token: string; userId: string }> {
    const res = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        inviteCode,
        username,
        nickname,
        password: 'password123',
      }),
    });
    const body = (await res.json()) as { ok: boolean; token: string; user: { id: string } };
    return { token: body.token, userId: body.user.id };
  }

  it('enforces invite code gate, runs Splendor over Socket.IO, blocks out-of-turn/spectator commands', async () => {
    const app = await buildApp({
      port: 0,
      host: '127.0.0.1',
      sqlitePath: ':memory:',
      serverInviteCode: 'secret-crew',
      jwtSecret: 'test-jwt-secret',
      loggerLevel: 'silent',
    });
    const address = await app.fastify.listen({ port: 0, host: '127.0.0.1' });
    cleanups.push(() => app.close());

    // Wrong invite code rejected
    const badReg = await fetch(`${address}/api/auth/register`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        inviteCode: 'wrong-code',
        username: 'intruder',
        nickname: 'Intruder',
        password: 'password123',
      }),
    });
    expect(badReg.status).toBe(403);

    const u1 = await registerUser(address, 'alice', 'Alice');
    const u2 = await registerUser(address, 'bob', 'Bob');
    const spec = await registerUser(address, 'carol', 'Carol');

    // Catalog lists all registered games
    const gamesRes = await fetch(`${address}/api/games`);
    const gamesJson = (await gamesRes.json()) as { games: Array<{ gameId: string }> };
    expect(gamesJson.games.map((g) => g.gameId).sort()).toEqual([
      'avalon',
      'catan',
      'fengsheng',
      'lifeboat',
      'splendor',
      'uno',
    ]);

    // Alice creates a Splendor room
    const createRes = await fetch(`${address}/api/rooms`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${u1.token}`,
      },
      body: JSON.stringify({ gameId: 'splendor' }),
    });
    expect(createRes.status).toBe(201);
    const { room } = (await createRes.json()) as {
      room: { roomId: string; roomCode: string };
    };

    const s1 = await connectSocket(address, u1.token);
    const s2 = await connectSocket(address, u2.token);
    const sSpec = await connectSocket(address, spec.token);
    cleanups.push(async () => {
      s1.disconnect();
      s2.disconnect();
      sSpec.disconnect();
    });

    expect(
      (await emitWithAck<RoomActionAck>(s1, 'room:join', { roomCode: room.roomCode })).ok,
    ).toBe(true);
    expect(
      (await emitWithAck<RoomActionAck>(s2, 'room:join', { roomCode: room.roomCode })).ok,
    ).toBe(true);
    expect(
      (
        await emitWithAck<RoomActionAck>(sSpec, 'room:join', {
          roomCode: room.roomCode,
          asSpectator: true,
        })
      ).ok,
    ).toBe(true);

    await emitWithAck<RoomActionAck>(s2, 'room:ready', { roomId: room.roomId, ready: true });

    const viewP1 = waitForView<SplendorPlayerView>(s1);
    const viewP2 = waitForView<SplendorPlayerView>(s2);
    const startAck = await emitWithAck<RoomActionAck>(s1, 'room:start', { roomId: room.roomId });
    expect(startAck.ok).toBe(true);

    const initView1 = (await viewP1).view;
    await viewP2;
    expect(initView1.gameId).toBe('splendor');
    expect(initView1.seq).toBe(0);
    expect(initView1.currentTurnPlayerId).toBe(u1.userId);

    // Spectator cannot issue commands
    const specCmdAck = await emitWithAck<CommandAck>(sSpec, 'game:command', {
      roomId: room.roomId,
      commandId: 'cmd-spec-1',
      expectedSeq: 0,
      command: { type: 'TAKE_DIFFERENT_GEMS', colors: ['white', 'blue', 'green'] },
    });
    expect(specCmdAck.ok).toBe(false);
    expect(specCmdAck.errorCode).toBe('SPECTATOR_FORBIDDEN');

    // Out-of-turn player cannot issue commands
    const bobEarlyAck = await emitWithAck<CommandAck>(s2, 'game:command', {
      roomId: room.roomId,
      commandId: 'cmd-bob-early',
      expectedSeq: 0,
      command: { type: 'TAKE_DIFFERENT_GEMS', colors: ['white', 'blue', 'green'] },
    });
    expect(bobEarlyAck.ok).toBe(false);
    expect(bobEarlyAck.errorCode).toBe('NOT_YOUR_TURN');

    // Alice executes valid command
    const nextViewP1 = waitForView<SplendorPlayerView>(s1);
    const nextViewP2 = waitForView<SplendorPlayerView>(s2);
    const aliceAck = await emitWithAck<CommandAck>(s1, 'game:command', {
      roomId: room.roomId,
      commandId: 'cmd-alice-1',
      expectedSeq: 0,
      command: { type: 'TAKE_DIFFERENT_GEMS', colors: ['white', 'blue', 'green'] },
    });
    expect(aliceAck.ok).toBe(true);
    expect(aliceAck.seq).toBe(1);

    const v1After = (await nextViewP1).view;
    const v2After = (await nextViewP2).view;
    expect(v1After.seq).toBe(1);
    expect(v2After.currentTurnPlayerId).toBe(u2.userId);

    // Idempotent duplicate commandId returns cached ack without double execution
    const dupAck = await emitWithAck<CommandAck>(s1, 'game:command', {
      roomId: room.roomId,
      commandId: 'cmd-alice-1',
      expectedSeq: 0,
      command: { type: 'TAKE_DIFFERENT_GEMS', colors: ['white', 'blue', 'green'] },
    });
    expect(dupAck.ok).toBe(true);
    expect(dupAck.seq).toBe(1);
    expect(dupAck.deduplicated).toBe(true);
  });

  it('persists Lifeboat match in SQLite and seamlessly recovers active game after full server restart', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'deskgame-e2e-'));
    const dbPath = path.join(tmpDir, 'deskgame.sqlite');
    cleanups.push(async () => {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    });

    let app1: BuiltApp | null = await buildApp({
      port: 0,
      host: '127.0.0.1',
      sqlitePath: dbPath,
      serverInviteCode: 'secret-crew',
      jwtSecret: 'persist-secret',
      loggerLevel: 'silent',
    });
    const addr1 = await app1.fastify.listen({ port: 0, host: '127.0.0.1' });

    const players = await Promise.all([
      registerUser(addr1, 'p1', '玩家1'),
      registerUser(addr1, 'p2', '玩家2'),
      registerUser(addr1, 'p3', '玩家3'),
      registerUser(addr1, 'p4', '玩家4'),
    ]);

    const createRes = await fetch(`${addr1}/api/rooms`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${players[0].token}`,
      },
      body: JSON.stringify({ gameId: 'lifeboat' }),
    });
    const { room } = (await createRes.json()) as {
      room: { roomId: string; roomCode: string };
    };

    const sockets1 = await Promise.all(players.map((p) => connectSocket(addr1, p.token)));
    for (let i = 0; i < sockets1.length; i += 1) {
      await emitWithAck<RoomActionAck>(sockets1[i], 'room:join', { roomCode: room.roomCode });
      if (i > 0) {
        await emitWithAck<RoomActionAck>(sockets1[i], 'room:ready', {
          roomId: room.roomId,
          ready: true,
        });
      }
    }

    const initViewsPromises = sockets1.map((s) => waitForView<LifeboatPlayerView>(s));
    await emitWithAck<RoomActionAck>(sockets1[0], 'room:start', { roomId: room.roomId });
    const initViews = (await Promise.all(initViewsPromises)).map((r) => r.view);

    // Privacy check: each player sees ONLY their own love/hate targets and quartermasterPool only if active
    for (let i = 0; i < initViews.length; i += 1) {
      const v = initViews[i];
      const selfCount = v.characters.filter((c) => c.loveTarget !== null).length;
      expect(selfCount).toBe(1);
    }

    // Active picker picks 1 provision card (advances seq from 0 -> 1)
    const firstActorId = initViews[0].pendingInteraction.expectedActors[0];
    const actorIdx = players.findIndex((p) => p.userId === firstActorId);
    const pickerView = initViews[actorIdx];
    const pickedCardId = pickerView.availableActions!.canPickProvisionIds[0];

    const ack = await emitWithAck<CommandAck>(sockets1[actorIdx], 'game:command', {
      roomId: room.roomId,
      commandId: 'lb-cmd-1',
      expectedSeq: 0,
      command: { type: 'PICK_PROVISION', cardId: pickedCardId },
    });
    expect(ack.ok).toBe(true);
    expect(ack.seq).toBe(1);

    // Tear down sockets and entire server app1 (simulate server crash/restart)
    for (const s of sockets1) s.disconnect();
    await app1.close();
    app1 = null;

    // Boot fresh server app2 on the SAME SQLite file
    const app2 = await buildApp({
      port: 0,
      host: '127.0.0.1',
      sqlitePath: dbPath,
      serverInviteCode: 'secret-crew',
      jwtSecret: 'persist-secret',
      loggerLevel: 'silent',
    });
    const addr2 = await app2.fastify.listen({ port: 0, host: '127.0.0.1' });
    cleanups.push(() => app2.close());

    // Reconnect player 0 and rejoin by roomCode -> receives exact restored state at seq === 1!
    const reconnectedSocket = await connectSocket(addr2, players[0].token);
    cleanups.push(async () => {
      reconnectedSocket.disconnect();
    });

    const restoredViewPromise = waitForView<LifeboatPlayerView>(reconnectedSocket);
    const rejoinAck = await emitWithAck<RoomActionAck>(reconnectedSocket, 'room:join', {
      roomCode: room.roomCode,
    });
    expect(rejoinAck.ok).toBe(true);

    const restored = (await restoredViewPromise).view;
    expect(restored.gameId).toBe('lifeboat');
    expect(restored.seq).toBe(1);
    expect(restored.phase).toBe('QUARTERMASTER_PICK');
  });

  it('supports toggleable DLC configuration in rooms, dynamic player caps (6 -> 8 -> 7), ready reset, and game start', async () => {
    const app = await buildApp({
      port: 0,
      host: '127.0.0.1',
      sqlitePath: ':memory:',
      serverInviteCode: 'secret-crew',
      jwtSecret: 'dlc-e2e-secret',
      loggerLevel: 'silent',
    });
    const address = await app.fastify.listen({ port: 0, host: '127.0.0.1' });
    cleanups.push(() => app.close());

    // Verify /api/games returns availableDlcs for both games
    const gamesRes = await fetch(`${address}/api/games`);
    const gamesBody = (await gamesRes.json()) as {
      games: Array<{ gameId: string; availableDlcs: Array<{ dlcId: string }> }>;
    };
    const spl = gamesBody.games.find((g) => g.gameId === 'splendor')!;
    const lb = gamesBody.games.find((g) => g.gameId === 'lifeboat')!;
    expect(spl.availableDlcs.map((d) => d.dlcId)).toEqual([
      'cities',
      'trading_posts',
      'orient',
      'strongholds',
    ]);
    expect(lb.availableDlcs.map((d) => d.dlcId)).toEqual([
      'cannibalism',
      'liquid_courage',
      'weather_deck',
      'sharks_variant',
    ]);

    const users = await Promise.all(
      Array.from({ length: 7 }, (_, i) => registerUser(address, `u${i + 1}`, `玩家${i + 1}`)),
    );

    // Create default Lifeboat room (enabledDlcs: [], maxPlayers: 6)
    const createRes = await fetch(`${address}/api/rooms`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${users[0].token}`,
      },
      body: JSON.stringify({ gameId: 'lifeboat' }),
    });
    const { room } = (await createRes.json()) as {
      room: { roomId: string; roomCode: string; maxPlayers: number; enabledDlcs: string[] };
    };
    expect(room.enabledDlcs).toEqual([]);
    expect(room.maxPlayers).toBe(6);

    const sockets = await Promise.all(users.map((u) => connectSocket(address, u.token)));
    cleanups.push(async () => {
      for (const s of sockets) s.disconnect();
    });

    for (let i = 0; i < 6; i += 1) {
      await emitWithAck<RoomActionAck>(sockets[i], 'room:join', { roomCode: room.roomCode });
    }
    await emitWithAck<RoomActionAck>(sockets[1], 'room:ready', { roomId: room.roomId, ready: true });

    // Non-host cannot configure DLCs
    const nonHostCfg = await emitWithAck<RoomActionAck>(sockets[1], 'room:configure', {
      roomId: room.roomId,
      enabledDlcs: ['cannibalism'],
    });
    expect(nonHostCfg.ok).toBe(false);
    expect(nonHostCfg.errorCode).toBe('NOT_HOST');

    // Host enables cannibalism + liquid_courage + weather_deck -> maxPlayers becomes 8 and resets ready!
    const roomStateUpdatePromise = new Promise<{
      enabledDlcs: string[];
      maxPlayers: number;
      seats: Array<{ userId: string; ready: boolean }>;
    }>((resolve) => {
      sockets[1].once('room:state', (st) => resolve(st));
    });

    const hostCfg = await emitWithAck<RoomActionAck>(sockets[0], 'room:configure', {
      roomId: room.roomId,
      enabledDlcs: ['cannibalism', 'liquid_courage', 'weather_deck'],
    });
    expect(hostCfg.ok).toBe(true);

    const updatedRoom = await roomStateUpdatePromise;
    expect(updatedRoom.enabledDlcs).toEqual(['cannibalism', 'liquid_courage', 'weather_deck']);
    expect(updatedRoom.maxPlayers).toBe(8);
    expect(updatedRoom.seats.find((s) => s.userId === users[1].userId)?.ready).toBe(false);

    // 7th player can now join!
    const join7 = await emitWithAck<RoomActionAck>(sockets[6], 'room:join', {
      roomCode: room.roomCode,
    });
    expect(join7.ok).toBe(true);

    // Host CANNOT disable both character DLCs while 7 players are seated
    const shrinkFail = await emitWithAck<RoomActionAck>(sockets[0], 'room:configure', {
      roomId: room.roomId,
      enabledDlcs: [],
    });
    expect(shrinkFail.ok).toBe(false);
    expect(shrinkFail.errorCode).toBe('INVALID_DLC_CONFIG');

    // Host disables weather_deck & liquid_courage (keeping cannibalism -> maxPlayers 7)
    await emitWithAck<RoomActionAck>(sockets[0], 'room:configure', {
      roomId: room.roomId,
      enabledDlcs: ['cannibalism'],
    });

    // All non-host players ready up and start 7-player match!
    for (let i = 1; i < 7; i += 1) {
      await emitWithAck<RoomActionAck>(sockets[i], 'room:ready', {
        roomId: room.roomId,
        ready: true,
      });
    }

    const view0Promise = waitForView<LifeboatPlayerView>(sockets[0]);
    const startAck = await emitWithAck<RoomActionAck>(sockets[0], 'room:start', {
      roomId: room.roomId,
    });
    expect(startAck.ok).toBe(true);

    const startView = (await view0Promise).view;
    expect(startView.enabledDlcs).toEqual(['cannibalism']);
    expect(startView.characters).toHaveLength(7);
    expect(startView.characters.some((c) => c.characterId === 'dr_harter')).toBe(true);
    expect(startView.currentWeather).toBeNull();
  });

  it('supports quick passport auth, profile updates, room password enforcement, and sparring bot turns', async () => {
    const app = await buildApp({
      port: 0,
      host: '127.0.0.1',
      sqlitePath: ':memory:',
      serverInviteCode: 'deskgame2026',
      jwtSecret: 'bot-secret',
      loggerLevel: 'silent',
    });
    const address = await app.fastify.listen({ port: 0, host: '127.0.0.1' });
    cleanups.push(() => app.close());

    // Quick passport issues JWT with inviteCode + nickname only
    const passRes = await fetch(`${address}/api/auth/passport`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        inviteCode: 'deskgame2026',
        nickname: '星屑老大',
        avatar: '/assets/chars/lady_lauren.jpg',
      }),
    });
    expect(passRes.status).toBe(201);
    const { token: hostToken, user: hostUser } = (await passRes.json()) as {
      token: string;
      user: { id: string; nickname: string };
    };
    expect(hostUser.nickname).toBe('星屑老大');

    // Update profile works
    const profRes = await fetch(`${address}/api/auth/profile`, {
      method: 'PATCH',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${hostToken}`,
      },
      body: JSON.stringify({ nickname: '超级老大' }),
    });
    expect(profRes.status).toBe(200);
    const profBody = (await profRes.json()) as { user: { nickname: string } };
    expect(profBody.user.nickname).toBe('超级老大');

    // Guest joins via quick passport without explicit avatar -> assigned deterministic chibi avatar
    const guestPass = await fetch(`${address}/api/auth/passport`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        inviteCode: 'deskgame2026',
        nickname: '小访客',
      }),
    });
    const { token: guestToken, user: guestUser } = (await guestPass.json()) as {
      token: string;
      user: { avatar: string };
    };
    expect(guestUser.avatar).toMatch(/^\/assets\/avatars\/(ai|chibi)_.*\.jpg$/);

    // Host creates password-protected Splendor room
    const createRes = await fetch(`${address}/api/rooms`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${hostToken}`,
      },
      body: JSON.stringify({
        gameId: 'splendor',
        enabledDlcs: ['cities'],
        roomPassword: '8888',
      }),
    });
    expect(createRes.status).toBe(201);
    const { room } = (await createRes.json()) as {
      room: { roomId: string; roomCode: string; hasPassword: boolean };
    };
    expect(room.hasPassword).toBe(true);

    const sHost = await connectSocket(address, hostToken);
    const sGuest = await connectSocket(address, guestToken);
    cleanups.push(async () => {
      sHost.disconnect();
      sGuest.disconnect();
    });

    // Wrong password rejected for guest
    const badJoin = await emitWithAck<RoomActionAck>(sGuest, 'room:join', {
      roomCode: room.roomCode,
      roomPassword: '0000',
    });
    expect(badJoin.ok).toBe(false);
    expect(badJoin.errorCode).toBe('INVALID_ROOM_PASSWORD');

    // Host joins without needing re-entry, adds a sparring bot, starts game!
    expect(
      (await emitWithAck<RoomActionAck>(sHost, 'room:join', { roomCode: room.roomCode })).ok,
    ).toBe(true);
    expect(
      (await emitWithAck<RoomActionAck>(sHost, 'room:add_bot', { roomId: room.roomId })).ok,
    ).toBe(true);

    const view0Promise = waitForView<SplendorPlayerView>(sHost);
    expect(
      (await emitWithAck<RoomActionAck>(sHost, 'room:start', { roomId: room.roomId })).ok,
    ).toBe(true);

    const v0 = (await view0Promise).view;
    expect(v0.seq).toBe(0);
    expect(v0.cities.length).toBe(3);

    // Wait for both seq 1 (host move) and seq 2 (automated bot response!)
    const botMovedPromise = new Promise<SplendorPlayerView>((resolve) => {
      const handler = (payload: { view: SplendorPlayerView }) => {
        if (payload.view.seq >= 2) {
          sHost.off('game:view_sync', handler);
          resolve(payload.view);
        }
      };
      sHost.on('game:view_sync', handler);
    });

    const hostMoveAck = await emitWithAck<CommandAck>(sHost, 'game:command', {
      roomId: room.roomId,
      commandId: 'host-turn-1',
      expectedSeq: 0,
      command: { type: 'TAKE_DIFFERENT_GEMS', colors: ['white', 'blue', 'green'] },
    });
    expect(hostMoveAck.ok).toBe(true);

    const afterBotView = await botMovedPromise;
    expect(afterBotView.seq).toBeGreaterThanOrEqual(2);
    expect(afterBotView.currentTurnPlayerId).toBe(hostUser.id);
  });

  it('enforces host-only room:close, evicts all players & bots, and supports reopening a fresh room', async () => {
    const app = await buildApp({
      port: 0,
      host: '127.0.0.1',
      sqlitePath: ':memory:',
      serverInviteCode: 'secret-crew',
      jwtSecret: 'close-secret',
      loggerLevel: 'silent',
    });
    const address = await app.fastify.listen({ port: 0, host: '127.0.0.1' });
    cleanups.push(() => app.close());

    const uHost = await registerUser(address, 'host_close', '老房主');
    const uGuest = await registerUser(address, 'guest_close', '小跟班');

    const createRes = await fetch(`${address}/api/rooms`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${uHost.token}`,
      },
      body: JSON.stringify({
        gameId: 'splendor',
        enabledDlcs: ['cities'],
      }),
    });
    const { room: oldRoom } = (await createRes.json()) as {
      room: { roomId: string; roomCode: string };
    };

    const sHost = await connectSocket(address, uHost.token);
    const sGuest = await connectSocket(address, uGuest.token);
    cleanups.push(async () => {
      sHost.disconnect();
      sGuest.disconnect();
    });

    await emitWithAck<RoomActionAck>(sHost, 'room:join', { roomCode: oldRoom.roomCode });
    await emitWithAck<RoomActionAck>(sGuest, 'room:join', { roomCode: oldRoom.roomCode });
    await emitWithAck<RoomActionAck>(sHost, 'room:add_bot', { roomId: oldRoom.roomId });
    await emitWithAck<RoomActionAck>(sGuest, 'room:ready', {
      roomId: oldRoom.roomId,
      ready: true,
    });
    await emitWithAck<RoomActionAck>(sHost, 'room:start', { roomId: oldRoom.roomId });

    // Non-host trying to close must be rejected!
    const denied = await emitWithAck<RoomActionAck>(sGuest, 'room:close', {
      roomId: oldRoom.roomId,
      reopen: false,
    });
    expect(denied.ok).toBe(false);
    expect(denied.errorCode).toBe('NOT_HOST');

    // Listen for room:closed eviction event on guest socket
    const guestEvictedPromise = new Promise<{
      roomId: string;
      roomCode: string;
      reopenedRoomCode?: string;
    }>((resolve) => {
      sGuest.once('room:closed', (ev) => resolve(ev));
    });

    // Host closes active playing room with reopen: true
    const reopenAck = await emitWithAck<RoomActionAck>(sHost, 'room:close', {
      roomId: oldRoom.roomId,
      reopen: true,
    });
    expect(reopenAck.ok).toBe(true);
    expect(reopenAck.room).toBeDefined();
    expect(reopenAck.room!.roomCode).not.toBe(oldRoom.roomCode);
    expect(reopenAck.room!.status).toBe('WAITING');
    expect(reopenAck.room!.seats).toHaveLength(1);
    expect(reopenAck.room!.enabledDlcs).toEqual(['cities']);

    const evictedEvent = await guestEvictedPromise;
    expect(evictedEvent.roomId).toBe(oldRoom.roomId);
    expect(evictedEvent.reopenedRoomCode).toBe(reopenAck.room!.roomCode);

    // Old room code must now be inaccessible
    const oldFetch = await fetch(`${address}/api/rooms/${oldRoom.roomCode}`, {
      headers: { authorization: `Bearer ${uHost.token}` },
    });
    expect(oldFetch.status).toBe(404);

    // Host closes the newly reopened room with reopen: false -> 0 active rooms left
    const finalCloseAck = await emitWithAck<RoomActionAck>(sHost, 'room:close', {
      roomId: reopenAck.room!.roomId,
      reopen: false,
    });
    expect(finalCloseAck.ok).toBe(true);

    const openListRes = await fetch(`${address}/api/rooms`, {
      headers: { authorization: `Bearer ${uHost.token}` },
    });
    const openList = (await openListRes.json()) as { rooms: unknown[] };
    expect(openList.rooms).toHaveLength(0);
  });

  it('tracks guest visitors and real-time authenticated online player counts across socket lifecycle', async () => {
    const app = await buildApp({
      port: 0,
      host: '127.0.0.1',
      sqlitePath: ':memory:',
      serverInviteCode: 'secret-crew',
      jwtSecret: 'presence-secret',
      loggerLevel: 'silent',
    });
    const address = await app.fastify.listen({ port: 0, host: '127.0.0.1' });
    cleanups.push(() => app.close());

    // Unauthenticated visitor hitting homepage registers as 1 online visitor
    const visRes = await fetch(`${address}/api/presence?visitorId=tab_visitor_1`);
    const visJson = (await visRes.json()) as {
      ok: boolean;
      presence: { onlineCount: number; guestVisitorCount: number; authenticatedCount: number };
    };
    expect(visJson.ok).toBe(true);
    expect(visJson.presence.guestVisitorCount).toBe(1);
    expect(visJson.presence.onlineCount).toBe(1);

    const u1 = await registerUser(address, 'pres_u1', '阿喵一');
    const u2 = await registerUser(address, 'pres_u2', '阿喵二');
    const s1 = await connectSocket(address, u1.token);
    const s2 = await connectSocket(address, u2.token);
    cleanups.push(async () => {
      s1.disconnect();
      s2.disconnect();
    });

    const pRes = await fetch(`${address}/api/presence`, {
      headers: { authorization: `Bearer ${u1.token}` },
    });
    const pJson = (await pRes.json()) as {
      presence: { authenticatedCount: number; players: Array<{ nickname: string }> };
    };
    expect(pJson.presence.authenticatedCount).toBe(2);
    expect(pJson.presence.players.map((p) => p.nickname).sort()).toEqual(['阿喵一', '阿喵二']);
  });

  it('enforces one room per user and auto-dissolves empty rooms (both WAITING and bot-only PLAYING)', async () => {
    const app = await buildApp({
      port: 0,
      host: '127.0.0.1',
      sqlitePath: ':memory:',
      serverInviteCode: 'secret-crew',
      jwtSecret: 'single-room-secret',
      loggerLevel: 'silent',
    });
    const address = await app.fastify.listen({ port: 0, host: '127.0.0.1' });
    cleanups.push(() => app.close());

    const alice = await registerUser(address, 'sr_alice', '爱丽丝');
    const bob = await registerUser(address, 'sr_bob', '鲍勃');
    const sAlice = await connectSocket(address, alice.token);
    const sBob = await connectSocket(address, bob.token);
    cleanups.push(async () => {
      sAlice.disconnect();
      sBob.disconnect();
    });

    const listRooms = async () => {
      const res = await fetch(`${address}/api/rooms`, {
        headers: { authorization: `Bearer ${alice.token}` },
      });
      const json = (await res.json()) as { rooms: Array<{ roomId: string; roomCode: string; hostUserId: string }> };
      return json.rooms;
    };

    // 1. Alice creates Room A (UNO), joins, adds a bot, then creates Room B (Catan) -> Room A auto-dissolves!
    const rA = (
      await (
        await fetch(`${address}/api/rooms`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', authorization: `Bearer ${alice.token}` },
          body: JSON.stringify({ gameId: 'uno' }),
        })
      ).json()
    ).room as { roomId: string; roomCode: string };
    expect((await emitWithAck<RoomActionAck>(sAlice, 'room:join', { roomCode: rA.roomCode })).ok).toBe(true);
    expect((await emitWithAck<RoomActionAck>(sAlice, 'room:add_bot', { roomId: rA.roomId })).ok).toBe(true);

    const rB = (
      await (
        await fetch(`${address}/api/rooms`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', authorization: `Bearer ${alice.token}` },
          body: JSON.stringify({ gameId: 'uno' }),
        })
      ).json()
    ).room as { roomId: string; roomCode: string };
    expect((await emitWithAck<RoomActionAck>(sAlice, 'room:join', { roomCode: rB.roomCode })).ok).toBe(true);

    const afterSwitch = await listRooms();
    expect(afterSwitch.map((r) => r.roomId)).toEqual([rB.roomId]);

    // 2. Alice starts Room B with a bot (PLAYING) then clicks room:leave -> zero humans left -> Room B dissolves!
    expect((await emitWithAck<RoomActionAck>(sAlice, 'room:add_bot', { roomId: rB.roomId })).ok).toBe(true);
    expect((await emitWithAck<RoomActionAck>(sAlice, 'room:start', { roomId: rB.roomId })).ok).toBe(true);
    expect((await emitWithAck<RoomActionAck>(sAlice, 'room:leave', { roomId: rB.roomId })).ok).toBe(true);
    expect(await listRooms()).toEqual([]);

    // 3. Alice & Bob share Room C; Bob creates Room D (with password); Alice fails wrong password (stays in C),
    //    then Alice joins Room D with right password -> Room C remains alive with Bob if still there, or dissolves once empty!
    const rC = (
      await (
        await fetch(`${address}/api/rooms`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', authorization: `Bearer ${alice.token}` },
          body: JSON.stringify({ gameId: 'splendor' }),
        })
      ).json()
    ).room as { roomId: string; roomCode: string };
    expect((await emitWithAck<RoomActionAck>(sAlice, 'room:join', { roomCode: rC.roomCode })).ok).toBe(true);
    expect((await emitWithAck<RoomActionAck>(sBob, 'room:join', { roomCode: rC.roomCode })).ok).toBe(true);

    // Bob creates Room D -> Bob automatically leaves Room C, Alice stays in Room C!
    const rD = (
      await (
        await fetch(`${address}/api/rooms`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', authorization: `Bearer ${bob.token}` },
          body: JSON.stringify({ gameId: 'splendor', roomPassword: '9999' }),
        })
      ).json()
    ).room as { roomId: string; roomCode: string };
    expect((await emitWithAck<RoomActionAck>(sBob, 'room:join', { roomCode: rD.roomCode })).ok).toBe(true);
    expect((await listRooms()).map((r) => r.roomId).sort()).toEqual([rC.roomId, rD.roomId].sort());

    // Wrong password must NOT evict Alice from Room C
    const wrongJoin = await emitWithAck<RoomActionAck>(sAlice, 'room:join', {
      roomCode: rD.roomCode,
      roomPassword: '0000',
    });
    expect(wrongJoin.ok).toBe(false);
    expect((await listRooms()).map((r) => r.roomId).sort()).toEqual([rC.roomId, rD.roomId].sort());

    // Correct password moves Alice to Room D and auto-dissolves now-empty Room C!
    expect(
      (
        await emitWithAck<RoomActionAck>(sAlice, 'room:join', {
          roomCode: rD.roomCode,
          roomPassword: '9999',
        })
      ).ok,
    ).toBe(true);
    expect((await listRooms()).map((r) => r.roomId)).toEqual([rD.roomId]);

    // When both Bob and Alice leave Room D, Room D also dissolves -> 0 rooms left
    expect((await emitWithAck<RoomActionAck>(sBob, 'room:leave', { roomId: rD.roomId })).ok).toBe(true);
    const roomsWithAliceOnly = await listRooms();
    expect(roomsWithAliceOnly).toHaveLength(1);
    expect(roomsWithAliceOnly[0].hostUserId).toBe(alice.userId);

    expect((await emitWithAck<RoomActionAck>(sAlice, 'room:leave', { roomId: rD.roomId })).ok).toBe(true);
    expect(await listRooms()).toEqual([]);
  });
});
