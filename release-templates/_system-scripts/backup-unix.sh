#!/usr/bin/env bash
# Free GST Billing — Unix backup.
set -e
SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
DATA_DIR="${FGSB_HOME:-$SCRIPT_DIR}/data"   # FGSB_HOME: the .deb / AppImage keep data outside the app
BACKUPS_HOME="$HOME/Documents/FreeGSTBill Backups"

if [ ! -d "$DATA_DIR" ]; then
  echo "  No data folder found — nothing to back up."
  exit 0
fi

mkdir -p "$BACKUPS_HOME"
STAMP=$(date +'%Y-%m-%d_%H-%M-%S')
OUT="$BACKUPS_HOME/backup-$STAMP.zip"

echo ""
echo "  Saving to: $BACKUPS_HOME"
# v1.10.90 (ERR-121) - only the books: the daily copies in data/backups made the
# ZIP up to 30 times bigger, and phone-access holds this computer's private key.
# The same list as server.js NOT_BACKED_UP.
( cd "$DATA_DIR" && zip -qr "$OUT" . -x 'backups/*' 'phone-access/*' errors.log port.txt server.lock )

SIZE=$(du -h "$OUT" | cut -f1)
echo ""
echo "  ✅ Backup created — $SIZE"
echo "  Saved: $OUT"

# Open the folder in the OS file manager (the app shows the place itself).
if [ -n "$FGSB_FROM_APP" ]; then :
elif command -v open >/dev/null 2>&1; then open "$BACKUPS_HOME"
elif command -v xdg-open >/dev/null 2>&1; then xdg-open "$BACKUPS_HOME"
fi
