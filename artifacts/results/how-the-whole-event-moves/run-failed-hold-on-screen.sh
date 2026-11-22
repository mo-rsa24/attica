#!/usr/bin/env bash
# Shows the failed-hold publish in a real browser, on a fresh copy of the committed database.
# Holds the shared app lock while the app runs, and stops only the two processes it started.
set -u
export REPO=/home/molef/Work/attica SCRATCH=/tmp/attica-loop-arch
export OUT="$REPO/artifacts/results/how-the-whole-event-moves"
export ARCH_DB="$SCRATCH/screen/db.sqlite3" PYTHONPATH="$SCRATCH:." DJANGO_SETTINGS_MODULE=loop_settings
PY=/home/molef/lobola/bin/python

mkdir -p "$SCRATCH/screen"
git -C "$REPO" show HEAD:backend/main/db.sqlite3 > "$ARCH_DB"
before=$(sha256sum "$REPO/backend/main/db.sqlite3" | cut -d' ' -f1)
cd "$REPO/backend/main"
"$PY" "$OUT/failed-hold-data.py" setup "$SCRATCH/screen/session.json" 2>&1 | tail -1

flock -n -E 75 "$REPO/artifacts/notes/progress/.app.lock" bash -c '
  if ss -ltn | grep -Eq ":(8000|5173)\b"; then echo "port 8000 or 5173 is in use"; exit 76; fi
  cd "$REPO/backend/main"
  /home/molef/lobola/bin/daphne -b 127.0.0.1 -p 8000 main.asgi:application >"$SCRATCH/screen/backend.log" 2>&1 &
  BACKEND=$!
  cd "$REPO/frontend"
  ./node_modules/.bin/vite >"$SCRATCH/screen/vite.log" 2>&1 &
  VITE=$!
  trap "kill $BACKEND $VITE 2>/dev/null" EXIT
  curl -s -o /dev/null --retry 40 --retry-connrefused --retry-delay 1 http://127.0.0.1:8000/
  curl -s -o /dev/null --retry 40 --retry-connrefused --retry-delay 1 http://localhost:5173/
  cd "$SCRATCH/screen" && node "$OUT/failed-hold-drive.mjs" "$SCRATCH/screen/session.json" "$OUT"
'
code=$?
[ "$code" -eq 0 ] || { echo "stopped with exit $code"; exit "$code"; }
cd "$REPO/backend/main"
"$PY" "$OUT/failed-hold-data.py" check "$SCRATCH/screen/session.json" 2>&1 | tail -1 | tee "$SCRATCH/screen/after-publish.json"
python3 -I - "$OUT/failed-hold-screen.json" "$SCRATCH/screen/after-publish.json" <<'CHECK'
import json, sys
result = json.load(open(sys.argv[1]))
result["after_publish"] = json.load(open(sys.argv[2]))
json.dump(result, open(sys.argv[1], "w"), indent=1)
CHECK
[ "$before" = "$(sha256sum "$REPO/backend/main/db.sqlite3" | cut -d' ' -f1)" ] && echo "real database unchanged" || echo "REAL DATABASE CHANGED DURING THIS RUN"
