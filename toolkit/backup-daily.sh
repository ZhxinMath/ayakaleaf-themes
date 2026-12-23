#!/usr/bin/env bash
set -euo pipefail

# Optional local off-site encryption & sync config (~/.config/ayakaleaf/backup.env):
#   BACKUP_KEY_FILE="$HOME/.config/ayakaleaf/backup.key"
#   OFFSITE_SSH_KEY="$HOME/.ssh/overleaf_tunnel_ed25519"
#   OFFSITE_TARGET="YOUR_CLOUD_USER@YOUR_CLOUD_IP"
#   OFFSITE_DIR="$HOME/ayakaleaf-encrypted-backups"
if [ -f "$HOME/.config/ayakaleaf/backup.env" ]; then
  # shellcheck disable=SC1090
  source "$HOME/.config/ayakaleaf/backup.env"
fi

STAMP=$(date +%F_%H%M)
BACKUP_ROOT="${BACKUP_ROOT:-$HOME/ayakaleaf-backups}"
TOOLKIT_DIR="${TOOLKIT_DIR:-$HOME/ayakaleaf-toolkit}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
DEST="$BACKUP_ROOT/$STAMP"

mkdir -p "$DEST"
echo "[$(date)] Starting Ayakaleaf Pro backup -> $DEST"

docker exec mongo mongodump --archive --gzip > "$DEST/mongo.archive.gz"
tar -czf "$DEST/config.tar.gz" -C "$TOOLKIT_DIR" config overlay 2>/dev/null || tar -czf "$DEST/config.tar.gz" -C "$TOOLKIT_DIR" config

for d in sharelatex overleaf; do
  if [ -d "$TOOLKIT_DIR/data/$d" ]; then
    tar -czf "$DEST/${d}-data.tar.gz" -C "$TOOLKIT_DIR/data" "$d"
  fi
done

# Prune local backups older than RETENTION_DAYS
find "$BACKUP_ROOT" -mindepth 1 -maxdepth 1 -type d -mtime +"$RETENTION_DAYS" -exec rm -rf {} +
echo "[$(date)] Local backup completed: $(du -sh "$DEST" | cut -f1)"

# Optional client-side AES-256-CBC (PBKDF2, 100k iterations) encryption + off-site SSH upload
if [ -n "${BACKUP_KEY_FILE:-}" ] && [ -f "${BACKUP_KEY_FILE}" ] && [ -n "${OFFSITE_TARGET:-}" ]; then
  ENC_BUNDLE="/tmp/ayakaleaf-backup-${STAMP}.tar.gz.enc"
  trap 'rm -f "$ENC_BUNDLE"' EXIT
  tar -czf - -C "$BACKUP_ROOT" "$STAMP" | openssl enc -aes-256-cbc -pbkdf2 -iter 100000 -salt -pass "file:${BACKUP_KEY_FILE}" -out "$ENC_BUNDLE"
  SSH_OPTS="-o BatchMode=yes -o StrictHostKeyChecking=accept-new"
  if [ -n "${OFFSITE_SSH_KEY:-}" ] && [ -f "${OFFSITE_SSH_KEY}" ]; then
    SSH_OPTS="$SSH_OPTS -i ${OFFSITE_SSH_KEY} -o IdentitiesOnly=yes"
  fi
  REMOTE_DIR="${OFFSITE_DIR:-~/ayakaleaf-encrypted-backups}"
  # shellcheck disable=SC2086
  scp $SSH_OPTS "$ENC_BUNDLE" "${OFFSITE_TARGET}:${REMOTE_DIR}/ayakaleaf-${STAMP}.tar.gz.enc"
  rm -f "$ENC_BUNDLE"
  echo "[$(date)] Off-site AES-256 encrypted backup uploaded -> ${OFFSITE_TARGET}:${REMOTE_DIR}/ayakaleaf-${STAMP}.tar.gz.enc"
fi
