import type { DatabaseSync } from 'node:sqlite';
import type { MatchSummary, RoomSeat, RoomStatus, UserProfile } from '@deskgame/shared';

export interface UserRecord extends UserProfile {
  passwordHash: string;
}

export interface RoomDbRecord {
  roomId: string;
  roomCode: string;
  gameId: string;
  hostUserId: string;
  status: RoomStatus;
  options: Record<string, unknown>;
  seats: RoomSeat[];
  createdAt: string;
}

export interface GameSnapshotRecord {
  roomId: string;
  seq: number;
  fullState: unknown;
  updatedAt: string;
}

export class UserRepository {
  constructor(private readonly db: DatabaseSync) {}

  create(user: UserRecord): void {
    this.db
      .prepare(
        `INSERT INTO users (id, username, nickname, avatar, password_hash, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run(
        user.id,
        user.username,
        user.nickname,
        user.avatar,
        user.passwordHash,
        user.createdAt,
      );
  }

  findByUsername(username: string): UserRecord | null {
    const row = this.db
      .prepare(
        `SELECT id, username, nickname, avatar, password_hash, created_at
         FROM users WHERE username = ?`,
      )
      .get(username) as
      | {
          id: string;
          username: string;
          nickname: string;
          avatar: string;
          password_hash: string;
          created_at: string;
        }
      | undefined;

    if (!row) return null;
    return {
      id: row.id,
      username: row.username,
      nickname: row.nickname,
      avatar: row.avatar,
      passwordHash: row.password_hash,
      createdAt: row.created_at,
    };
  }

  findById(id: string): UserProfile | null {
    const row = this.db
      .prepare(`SELECT id, username, nickname, avatar, created_at FROM users WHERE id = ?`)
      .get(id) as
      | {
          id: string;
          username: string;
          nickname: string;
          avatar: string;
          created_at: string;
        }
      | undefined;

    if (!row) return null;
    return {
      id: row.id,
      username: row.username,
      nickname: row.nickname,
      avatar: row.avatar,
      createdAt: row.created_at,
    };
  }

  updateProfile(id: string, nickname: string, avatar: string): UserProfile | null {
    this.db
      .prepare(`UPDATE users SET nickname = ?, avatar = ? WHERE id = ?`)
      .run(nickname, avatar, id);
    return this.findById(id);
  }
}

export class RoomRepository {
  constructor(private readonly db: DatabaseSync) {}

  create(room: RoomDbRecord): void {
    this.db
      .prepare(
        `INSERT INTO rooms (room_id, room_code, game_id, host_user_id, status, options_json, seats_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        room.roomId,
        room.roomCode,
        room.gameId,
        room.hostUserId,
        room.status,
        JSON.stringify(room.options),
        JSON.stringify(room.seats),
        room.createdAt,
      );
  }

  private mapRow(row: {
    room_id: string;
    room_code: string;
    game_id: string;
    host_user_id: string;
    status: string;
    options_json: string;
    seats_json: string;
    created_at: string;
  }): RoomDbRecord {
    return {
      roomId: row.room_id,
      roomCode: row.room_code,
      gameId: row.game_id,
      hostUserId: row.host_user_id,
      status: row.status as RoomStatus,
      options: JSON.parse(row.options_json) as Record<string, unknown>,
      seats: JSON.parse(row.seats_json) as RoomSeat[],
      createdAt: row.created_at,
    };
  }

  findByCode(roomCode: string): RoomDbRecord | null {
    const row = this.db
      .prepare(`SELECT * FROM rooms WHERE room_code = ?`)
      .get(roomCode.toUpperCase()) as Parameters<RoomRepository['mapRow']>[0] | undefined;
    return row ? this.mapRow(row) : null;
  }

  findById(roomId: string): RoomDbRecord | null {
    const row = this.db.prepare(`SELECT * FROM rooms WHERE room_id = ?`).get(roomId) as
      | Parameters<RoomRepository['mapRow']>[0]
      | undefined;
    return row ? this.mapRow(row) : null;
  }

  listOpenRooms(): RoomDbRecord[] {
    const rows = this.db
      .prepare(
        `SELECT * FROM rooms WHERE status IN ('WAITING', 'PLAYING') ORDER BY created_at DESC`,
      )
      .all() as Array<Parameters<RoomRepository['mapRow']>[0]>;
    return rows.map((r) => this.mapRow(r));
  }

  countActiveRooms(): number {
    const row = this.db
      .prepare(`SELECT COUNT(*) as cnt FROM rooms WHERE status IN ('WAITING', 'PLAYING')`)
      .get() as { cnt: number };
    return row.cnt;
  }

  updateRoomMetadata(
    roomId: string,
    status: RoomStatus,
    hostUserId: string,
    seats: RoomSeat[],
    options?: Record<string, unknown>,
  ): void {
    if (options !== undefined) {
      this.db
        .prepare(
          `UPDATE rooms SET status = ?, host_user_id = ?, seats_json = ?, options_json = ? WHERE room_id = ?`,
        )
        .run(status, hostUserId, JSON.stringify(seats), JSON.stringify(options), roomId);
    } else {
      this.db
        .prepare(`UPDATE rooms SET status = ?, host_user_id = ?, seats_json = ? WHERE room_id = ?`)
        .run(status, hostUserId, JSON.stringify(seats), roomId);
    }
  }
}

export class GamePersistenceRepository {
  constructor(private readonly db: DatabaseSync) {}

  saveInitialGameState(
    roomId: string,
    hostUserId: string,
    seats: RoomSeat[],
    fullState: unknown,
    nowIso: string,
  ): void {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      this.db
        .prepare(`UPDATE rooms SET status = 'PLAYING', host_user_id = ?, seats_json = ? WHERE room_id = ?`)
        .run(hostUserId, JSON.stringify(seats), roomId);

      this.db
        .prepare(
          `INSERT INTO game_snapshots (room_id, seq, full_state_json, updated_at)
           VALUES (?, 0, ?, ?)
           ON CONFLICT(room_id) DO UPDATE SET
             seq = excluded.seq,
             full_state_json = excluded.full_state_json,
             updated_at = excluded.updated_at`,
        )
        .run(roomId, JSON.stringify(fullState), nowIso);

      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  saveStepTransaction(params: {
    roomId: string;
    seq: number;
    actorId: string;
    commandId: string;
    command: unknown;
    events: unknown[];
    nextState: unknown;
    matchSummary: MatchSummary | null;
    matchResultId: string | null;
    nowIso: string;
  }): void {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      this.db
        .prepare(
          `INSERT INTO game_snapshots (room_id, seq, full_state_json, updated_at)
           VALUES (?, ?, ?, ?)
           ON CONFLICT(room_id) DO UPDATE SET
             seq = excluded.seq,
             full_state_json = excluded.full_state_json,
             updated_at = excluded.updated_at`,
        )
        .run(params.roomId, params.seq, JSON.stringify(params.nextState), params.nowIso);

      this.db
        .prepare(
          `INSERT INTO game_action_logs (room_id, seq, actor_id, command_id, command_json, events_json, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          params.roomId,
          params.seq,
          params.actorId,
          params.commandId,
          JSON.stringify(params.command),
          JSON.stringify(params.events),
          params.nowIso,
        );

      if (params.matchSummary && params.matchResultId) {
        this.db
          .prepare(`UPDATE rooms SET status = 'FINISHED' WHERE room_id = ?`)
          .run(params.roomId);

        const finishedSummary: MatchSummary = {
          ...params.matchSummary,
          finishedAt: params.nowIso,
        };
        this.db
          .prepare(
            `INSERT INTO match_results (id, room_id, game_id, summary_json, finished_at)
             VALUES (?, ?, ?, ?, ?)
             ON CONFLICT(room_id) DO UPDATE SET
               summary_json = excluded.summary_json,
               finished_at = excluded.finished_at`,
          )
          .run(
            params.matchResultId,
            params.roomId,
            params.matchSummary.gameId,
            JSON.stringify(finishedSummary),
            params.nowIso,
          );
      }

      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  getSnapshot(roomId: string): GameSnapshotRecord | null {
    const row = this.db
      .prepare(`SELECT room_id, seq, full_state_json, updated_at FROM game_snapshots WHERE room_id = ?`)
      .get(roomId) as
      | { room_id: string; seq: number; full_state_json: string; updated_at: string }
      | undefined;

    if (!row) return null;
    return {
      roomId: row.room_id,
      seq: row.seq,
      fullState: JSON.parse(row.full_state_json),
      updatedAt: row.updated_at,
    };
  }

  deleteSnapshot(roomId: string): void {
    this.db.prepare(`DELETE FROM game_snapshots WHERE room_id = ?`).run(roomId);
  }

  listMatchResults(limit = 30): Array<{ id: string; roomId: string; summary: MatchSummary }> {
    const rows = this.db
      .prepare(`SELECT id, room_id, summary_json FROM match_results ORDER BY finished_at DESC LIMIT ?`)
      .all(limit) as Array<{ id: string; room_id: string; summary_json: string }>;

    return rows.map((r) => ({
      id: r.id,
      roomId: r.room_id,
      summary: JSON.parse(r.summary_json) as MatchSummary,
    }));
  }

  getMatchResultByRoomId(roomId: string): MatchSummary | null {
    const row = this.db
      .prepare(`SELECT summary_json FROM match_results WHERE room_id = ?`)
      .get(roomId) as { summary_json: string } | undefined;
    return row ? (JSON.parse(row.summary_json) as MatchSummary) : null;
  }
}
