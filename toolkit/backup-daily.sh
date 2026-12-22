#!/usr/bin/env bash
set -euo pipefail
STAMP=$(date +%F_%H%M)
DEST="$HOME/ayakaleaf-backups/$STAMP"
mkdir -p "$DEST"
echo "[$(date)] Starting Ayakaleaf Pro backup -> $DEST"
docker exec mongo mongodump --archive --gzip > "$DEST/mongo.archive.gz"
tar -czf "$DEST/config.tar.gz" -C "$HOME/ayakaleaf-toolkit" config overlay 2>/dev/null || tar -czf "$DEST/config.tar.gz" -C "$HOME/ayakaleaf-toolkit" config
if [ -d "$HOME/ayakaleaf-toolkit/data/sharelatex" ]; then
  tar -czf "$DEST/sharelatex-data.tar.gz" -C "$HOME/ayakaleaf-toolkit/data" sharelatex
fi
# Prune backups older than 14 days
find "$HOME/ayakaleaf-backups" -mindepth 1 -maxdepth 1 -type d -mtime +14 -exec rm -rf {} +
echo "[$(date)] Backup completed: $(du -sh "$DEST" | cut -f1)"
