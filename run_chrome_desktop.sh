#!/usr/bin/env bash
echo "======================================================================"
echo "          ULTRON AI - STARTING CHROME DESKTOP BRIDGE (NO EXTENSION)     "
echo "======================================================================"
echo ""

if ! command -v python3 &> /dev/null; then
    echo "[ERROR] python3 could not be found. Please install Python 3."
    exit 1
fi

echo "[OK] Python 3 found."
DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" >/dev/null 2>&1 && pwd )"
python3 "$DIR/python/chrome_runner.py" --auto-launch
