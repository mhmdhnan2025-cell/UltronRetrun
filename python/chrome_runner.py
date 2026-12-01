"""
Ultron AI - Python Chrome Desktop Bridge Runner.
Run this script locally to give Ultron 100% full access to Google Chrome
WITHOUT INSTALLING ANY EXTENSION!

Usage:
    python python/chrome_runner.py
    or
    python python/chrome_runner.py --auto-launch --interval 1.5
"""

import os
import sys
import time
import json
import signal
import argparse
import logging
from typing import Optional

# Add parent and current dir to path
CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
if CURRENT_DIR not in sys.path:
    sys.path.insert(0, CURRENT_DIR)

from chrome_cdp import (
    get_chrome_client,
    is_port_open,
    DEFAULT_CHROME_PORT,
    DEFAULT_MYRA_BACKEND_URL,
)

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] [CHROME_BRIDGE] %(message)s",
    datefmt="%H:%M:%S",
)
logger = logging.getLogger("chrome_runner")

running = True


def signal_handler(sig, frame):
    global running
    logger.info("Stopping Chrome Bridge Runner...")
    running = False
    sys.exit(0)


signal.signal(signal.SIGINT, signal_handler)
signal.signal(signal.SIGTERM, signal_handler)


def print_banner(port: int, myra_url: str):
    banner = f"""
======================================================================
         ULTRON AI - NATIVE CHROME DESKTOP RUNNER (ZERO EXTENSION)
======================================================================
  Mode:           Python Chrome DevTools Protocol (CDP) Bridge
  Chrome Port:    http://127.0.0.1:{port}
  Ultron Backend:   {myra_url}
  Extension Req:  NONE! (Direct Browser Debugging)
  Security:       Isolated to 127.0.0.1 (Localhost Only)
======================================================================
  [INFO] Synchronizing real Chrome tabs and windows with Ultron Assistant...
  [INFO] Press Ctrl+C at any time to stop.
======================================================================
"""
    print(banner)


def main():
    parser = argparse.ArgumentParser(description="Ultron Python Chrome CDP Runner")
    parser.add_argument("--port", type=int, default=DEFAULT_CHROME_PORT, help="Chrome remote debugging port (default: 9222)")
    parser.add_argument("--myra-url", default=DEFAULT_MYRA_BACKEND_URL, help="Ultron Web/Desktop app URL (default: http://127.0.0.1:3000)")
    parser.add_argument("--auto-launch", action="store_true", default=True, help="Auto launch Chrome with remote debugging if not running")
    parser.add_argument("--interval", type=float, default=1.5, help="Poll / sync interval in seconds")
    parser.add_argument("--isolated", action="store_true", default=False, help="Use isolated Chrome profile directory")
    args = parser.parse_args()

    print_banner(args.port, args.myra_url)
    client = get_chrome_client("127.0.0.1", args.port)

    # 1. Check if Chrome is listening
    if not is_port_open("127.0.0.1", args.port):
        if args.auto_launch:
            logger.info("Chrome is not running with remote debugging. Auto-launching Google Chrome...")
            res = client.launch_chrome(initial_url="https://www.google.com", isolated_profile=args.isolated)
            if not res.get("success"):
                if res.get("browserUnavailable"):
                    logger.info(res.get("message"))
                else:
                    logger.warning(f"Could not auto-launch Chrome: {res.get('error') or res.get('message')}")
                logger.info("To connect Chrome to Ultron, start Chrome with:")
                logger.info(f'  chrome.exe --remote-debugging-port={args.port}')
        else:
            logger.warning(f"Chrome remote debugging port {args.port} is closed. Please start Chrome with:")
            logger.warning(f'  chrome.exe --remote-debugging-port={args.port}')

    last_tab_count = -1
    consecutive_errors = 0

    while running:
        try:
            conn = client.check_connection()
            if conn.get("connected"):
                consecutive_errors = 0
                state = client.get_myra_browser_state()
                tab_count = state.get("totalTabs", 0)

                if tab_count != last_tab_count:
                    logger.info(f"Detected {tab_count} real Chrome tab(s). Syncing with Ultron...")
                    last_tab_count = tab_count

                # Sync to Ultron backend
                sync_res = client.sync_to_myra(args.myra_url)
                if not sync_res.get("success"):
                    # Ultron might not be running yet, log softly
                    pass

            else:
                consecutive_errors += 1
                if consecutive_errors % 10 == 1:
                    logger.warning(
                        f"Waiting for Chrome on port {args.port}... "
                        f"(Ensure Chrome is started with --remote-debugging-port={args.port})"
                    )

        except Exception as err:
            logger.error(f"Sync loop error: {err}")

        time.sleep(args.interval)


if __name__ == "__main__":
    main()
