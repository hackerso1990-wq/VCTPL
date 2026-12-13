#!/usr/bin/env bash
set -e

# ==============================================================================
# VCTP Platform - Dev Runner Script
# Launches Django Daphne ASGI server and Vite React Frontend Dev Server
# ==============================================================================

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$PROJECT_DIR"

echo "=================================================="
echo " Starting VCTP Cyber Training Platform"
echo "=================================================="

# Check virtualenv
if [ -f ".venv/bin/python" ]; then
    PYTHON_BIN=".venv/bin/python"
    # Use python -m daphne to avoid broken shebang in venv script
    DAPHNE_BIN="$PYTHON_BIN -m daphne"
else
    PYTHON_BIN="python"
    DAPHNE_BIN="python -m daphne"
fi

# Ensure database check passes
echo "[1/4] Checking Django system status..."
$PYTHON_BIN manage.py check

# Run Daphne in background (Integration instance: port 8001)
echo "[2/4] Starting Daphne ASGI Server on 127.0.0.1:8001..."
$DAPHNE_BIN -b 127.0.0.1 -p 8001 core.asgi:application &
DAPHNE_PID=$!
# Run Lab Queue Worker in background
echo "[3/4] Starting VCTP Lab Queue Worker..."
$PYTHON_BIN manage.py process_lab_queue --poll-interval 1.5 &
WORKER_PID=$!

# Trap signals for graceful shutdown
cleanup() {
    echo ""
    echo "Stopping VCTP servers..."
    kill $DAPHNE_PID 2>/dev/null || true
    kill $WORKER_PID 2>/dev/null || true
    exit 0
}
trap cleanup SIGINT SIGTERM EXIT

# Start Vite Frontend (Integration instance: port 5174)
echo "[4/4] Starting Vite React Dev Server on http://0.0.0.0:5174..."
echo "=================================================="
echo " VCTP Frontend:        http://localhost:5174"
echo " Django Templates:     http://127.0.0.1:8001/student/"
echo " REST API (via proxy): http://localhost:5174/api/"
echo " WebSocket Terminal:   ws://localhost:5174/ws/"
echo "=================================================="

npm run dev --prefix frontend -- --host 0.0.0.0 --port 5174
