#!/usr/bin/env bash
set -euo pipefail

DB_FILE="${1:-./data/deskgame.sqlite}"
BACKUP_DIR="${2:-./data/backups}"
mkdir -p "$BACKUP_DIR"

STAMP="$(date +%Y%m%d_%H%M%S)"
TARGET="$BACKUP_DIR/deskgame_${STAMP}.sqlite"

if command -v sqlite3 >/dev/null 2>&1; then
  sqlite3 "$DB_FILE" ".backup '$TARGET'"
else
  cp "$DB_FILE" "$TARGET"
fi

echo "SQLite backup created: $TARGET"
