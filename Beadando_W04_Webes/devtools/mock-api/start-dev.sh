#!/usr/bin/env bash
# A fejlesztői teszt-API (mock, :5200) és a statikus kliensszerver (:5500) indítása a háttérben.
# Használat: ./start-dev.sh [kliensmappa]   (alapértelmezés: a tároló MeetingNotes_HTML5 mappája)
set -euo pipefail
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RUN="$DIR/.run"
mkdir -p "$RUN"
CLIENT="${1:-$DIR/../../MeetingNotes_HTML5}"

start() { # név, parancs...
  local name="$1"; shift
  if [[ -f "$RUN/$name.pid" ]] && kill -0 "$(cat "$RUN/$name.pid")" 2>/dev/null; then
    echo "$name már fut (PID $(cat "$RUN/$name.pid"))."; return
  fi
  nohup "$@" >"$RUN/$name.log" 2>&1 &
  echo $! >"$RUN/$name.pid"
}
start mock-api node "$DIR/server.js"
start static node "$DIR/static.js" "$CLIENT"

wait_port() { # port
  for _ in $(seq 1 50); do
    if node -e "require('net').connect($1,'127.0.0.1').on('connect',()=>process.exit(0)).on('error',()=>process.exit(1))"; then return 0; fi
    sleep 0.1
  done
  return 1
}
wait_port 5200 || { echo "A mock-api nem indult el, lásd: $RUN/mock-api.log"; exit 1; }
wait_port 5500 || { echo "A statikus szerver nem indult el, lásd: $RUN/static.log"; exit 1; }
echo "Fejlesztői teszt-API (mock, NEM valódi AI): http://localhost:5200"
echo "Kliens: http://localhost:5500/   (naplók: $RUN/)"
echo "Leállítás: $DIR/stop-dev.sh"
