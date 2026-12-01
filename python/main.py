"""
Ultron Windows Automation Backend Entry Point.
Run with:
    python python/main.py
or:
    python -m python.main --port 5005
"""

import sys
import os
import argparse

# Ensure python folder is in sys.path
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
PARENT_DIR = os.path.dirname(BASE_DIR)
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)
if PARENT_DIR not in sys.path:
    sys.path.insert(0, PARENT_DIR)

from server import start_server


def print_banner(host: str, port: int):
    banner = f"""
==================================================================
           ULTRON AI ASSISTANT - WINDOWS AUTOMATION BACKEND         
==================================================================
  Status:      ONLINE
  Platform:    {sys.platform} ({'Windows Native' if sys.platform == 'win32' else 'POSIX/Simulation'})
  Endpoint:    http://{host}:{port}
  Health:      http://{host}:{port}/health
  Tools:       http://{host}:{port}/tools
  Auto-Chrome: ACTIVE (Zero-Extension DevTools Protocol)
==================================================================
  Ready to receive Windows UI & Chrome commands from TypeScript/Electron...
"""
    print(banner)


def main():
    parser = argparse.ArgumentParser(description="Ultron Windows Automation Service")
    parser.add_argument("--host", default="127.0.0.1", help="Host interface to bind (default 127.0.0.1)")
    parser.add_argument("--port", type=int, default=5005, help="Port to listen on (default 5005)")
    parser.add_argument("--myra-url", default="http://127.0.0.1:3000", help="Ultron Web/Electron URL (default http://127.0.0.1:3000)")
    parser.add_argument("--no-chrome", action="store_true", help="Disable automatic Chrome CDP management")
    args = parser.parse_args()

    # Security check: warn if binding to non-localhost
    if args.host not in ["127.0.0.1", "localhost"]:
        print("[SECURITY WARNING] Binding to non-localhost address is dangerous. Enforcing 127.0.0.1.")
        args.host = "127.0.0.1"

    print_banner(args.host, args.port)
    start_server(
        host=args.host,
        port=args.port,
        auto_chrome=not args.no_chrome,
        myra_url=args.myra_url,
    )


if __name__ == "__main__":
    main()
