import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export function openDatabase(sqlitePath: string): DatabaseSync {
  if (sqlitePath !== ':memory:') {
    const dir = path.dirname(sqlitePath);
    fs.mkdirSync(dir, { recursive: true });
  }

  const db = new DatabaseSync(sqlitePath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA busy_timeout = 5000;');

  runMigrations(db);
  return db;
}

function runMigrations(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      nickname TEXT NOT NULL,
      avatar TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS rooms (
      room_id TEXT PRIMARY KEY,
      room_code TEXT NOT NULL UNIQUE,
      game_id TEXT NOT NULL,
      host_user_id TEXT NOT NULL,
      status TEXT NOT NULL,
      options_json TEXT NOT NULL,
      seats_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (host_user_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS game_snapshots (
      room_id TEXT PRIMARY KEY,
      seq INTEGER NOT NULL,
      full_state_json TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (room_id) REFERENCES rooms(room_id)
    );

    CREATE TABLE IF NOT EXISTS game_action_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      room_id TEXT NOT NULL,
      seq INTEGER NOT NULL,
      actor_id TEXT NOT NULL,
      command_id TEXT NOT NULL,
      command_json TEXT NOT NULL,
      events_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (room_id) REFERENCES rooms(room_id)
    );

    CREATE INDEX IF NOT EXISTS idx_action_logs_room_seq
      ON game_action_logs(room_id, seq);

    CREATE TABLE IF NOT EXISTS match_results (
      id TEXT PRIMARY KEY,
      room_id TEXT NOT NULL UNIQUE,
      game_id TEXT NOT NULL,
      summary_json TEXT NOT NULL,
      finished_at TEXT NOT NULL,
      FOREIGN KEY (room_id) REFERENCES rooms(room_id)
    );
  `);
}
