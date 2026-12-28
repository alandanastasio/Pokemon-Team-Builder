#!/usr/bin/env bash
set -euo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PORT=5173
URL="http://localhost:${PORT}"
PID_FILE="/tmp/teambuilder-vite.pid"
LOG_FILE="/tmp/teambuilder-vite.log"

NO_OPEN=false
STOP_ONLY=false

for arg in "$@"; do
  case "$arg" in
    --stop) STOP_ONLY=true ;;
    --no-open) NO_OPEN=true ;;
    *)
      echo "Uso: $0 [--no-open | --stop]" >&2
      exit 1
      ;;
  esac
done

is_port_open() {
  python3 - "$PORT" <<'PY'
import socket, sys
port = int(sys.argv[1])
with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
    s.settimeout(0.3)
    sys.exit(0 if s.connect_ex(("127.0.0.1", port)) == 0 else 1)
PY
}

stop_server() {
  if [[ -f "$PID_FILE" ]]; then
    local pid
    pid="$(cat "$PID_FILE" 2>/dev/null || true)"
    if [[ -n "$pid" ]] && kill -0 "$pid" 2>/dev/null; then
      # Try killing the process group first (setsid), then the PID itself
      kill -- "-$pid" 2>/dev/null || kill "$pid" 2>/dev/null || true
      for _ in $(seq 1 20); do
        if ! kill -0 "$pid" 2>/dev/null; then
          break
        fi
        sleep 0.1
      done
    fi
    rm -f "$PID_FILE"
  fi
  # Ensure vite child process bound to our port is stopped if it survived
  pkill -f "vite.*--port ${PORT}" 2>/dev/null || true
}

if [[ "$STOP_ONLY" == true ]]; then
  stop_server
  echo "Team Builder detenido."
  exit 0
fi

if ! is_port_open; then
  cd "$APP_DIR"
  NPM_BIN="$(command -v npm || echo /usr/bin/npm)"
  if command -v setsid >/dev/null 2>&1; then
    setsid "$NPM_BIN" run dev -- --port "$PORT" --strictPort >"$LOG_FILE" 2>&1 </dev/null &
  else
    nohup "$NPM_BIN" run dev -- --port "$PORT" --strictPort >"$LOG_FILE" 2>&1 </dev/null &
  fi
  echo $! >"$PID_FILE"

  READY=false
  for _ in $(seq 1 60); do
    if is_port_open; then
      READY=true
      break
    fi
    sleep 0.25
  done

  if [[ "$READY" != true ]]; then
    echo "No se pudo iniciar el servidor en ${URL}. Revisá ${LOG_FILE}." >&2
    exit 1
  fi
fi

if [[ "$NO_OPEN" != true ]]; then
  nohup xdg-open "$URL" >/dev/null 2>&1 </dev/null &
fi

echo "Team Builder listo en ${URL}"
