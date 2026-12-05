#!/usr/bin/env bash
# A start-dev.sh által indított két szerver leállítása.
set -uo pipefail
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RUN="$DIR/.run"
for name in static mock-api; do
  pidfile="$RUN/$name.pid"
  if [[ -f "$pidfile" ]]; then
    pid="$(cat "$pidfile")"
    if kill -0 "$pid" 2>/dev/null; then
      kill "$pid" && echo "$name leállítva (PID $pid)."
      for _ in $(seq 1 30); do kill -0 "$pid" 2>/dev/null || break; sleep 0.1; done
    else
      echo "$name nem futott."
    fi
    rm -f "$pidfile"
  else
    echo "$name: nincs PID-fájl."
  fi
done
