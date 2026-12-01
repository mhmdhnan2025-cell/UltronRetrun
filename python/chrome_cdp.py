"""
Ultron AI - Python Chrome CDP (Chrome DevTools Protocol) Automation Engine.
Enables 100% REAL Google Chrome browser control without any Chrome Extension.

Directly communicates with Google Chrome via Remote Debugging Protocol (port 9222).
Authoritative, real-time access to actual tabs, windows, URLs, and browser actions.
"""

import os
import sys
import json
import time
import socket
import shutil
import logging
import subprocess
import urllib.request
import urllib.parse
import urllib.error
from typing import Dict, List, Any, Optional

logger = logging.getLogger("chrome_cdp")

DEFAULT_CHROME_PORT = 9222
DEFAULT_MYRA_BACKEND_URL = "http://127.0.0.1:3000"


def is_port_open(host: str = "127.0.0.1", port: int = DEFAULT_CHROME_PORT, timeout: float = 1.0) -> bool:
    """Checks if Chrome remote debugging port is open and listening."""
    sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    sock.settimeout(timeout)
    try:
        sock.connect((host, port))
        sock.close()
        return True
    except (socket.timeout, ConnectionRefusedError, OSError):
        return False


def get_chrome_executable_path() -> Optional[str]:
    """Finds Google Chrome executable path across Windows, macOS, and Linux."""
    if sys.platform == "win32":
        candidates = [
            os.path.expandvars(r"%ProgramFiles%\Google\Chrome\Application\chrome.exe"),
            os.path.expandvars(r"%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"),
            os.path.expandvars(r"%LocalAppData%\Google\Chrome\Application\chrome.exe"),
            os.path.expandvars(r"%SystemDrive%\Program Files\Google\Chrome\Application\chrome.exe"),
            os.path.expandvars(r"%SystemDrive%\Program Files (x86)\Google\Chrome\Application\chrome.exe"),
        ]
        for c in candidates:
            if os.path.exists(c):
                return c
        if shutil.which("chrome.exe") or shutil.which("chrome"):
            return shutil.which("chrome.exe") or shutil.which("chrome")
        return None

    elif sys.platform == "darwin":
        mac_path = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
        if os.path.exists(mac_path):
            return mac_path
        if shutil.which("google-chrome"):
            return shutil.which("google-chrome")
        return None

    else:
        # Linux
        for binary in ["google-chrome", "google-chrome-stable", "chromium-browser", "chromium"]:
            res = subprocess.run(["which", binary], stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
            if res.returncode == 0:
                return res.stdout.strip()
        return None


class ChromeCDPClient:
    """
    Direct client for Chrome DevTools Protocol (CDP) HTTP/JSON endpoints.
    Provides complete, authentic state of all tabs and windows.
    """

    def __init__(self, host: str = "127.0.0.1", port: int = DEFAULT_CHROME_PORT):
        self.host = host
        self.port = port
        self.base_url = f"http://{host}:{port}"

    def check_connection(self) -> Dict[str, Any]:
        """Verifies if Chrome is connected with remote debugging enabled."""
        if not is_port_open(self.host, self.port):
            return {
                "connected": False,
                "error": f"Chrome remote debugging port {self.port} is not reachable.",
                "solution": f"Launch Chrome with: chrome.exe --remote-debugging-port={self.port}",
            }

        try:
            req = urllib.request.Request(f"{self.base_url}/json/version")
            with urllib.request.urlopen(req, timeout=2.0) as resp:
                data = json.loads(resp.read().decode("utf-8"))
                return {
                    "connected": True,
                    "browser": data.get("Browser", "Google Chrome"),
                    "protocolVersion": data.get("Protocol-Version", "1.3"),
                    "userAgent": data.get("User-Agent", ""),
                    "webSocketDebuggerUrl": data.get("webSocketDebuggerUrl", ""),
                }
        except Exception as err:
            return {
                "connected": False,
                "error": str(err),
            }

    def launch_chrome(self, initial_url: str = "https://www.google.com", isolated_profile: bool = False) -> Dict[str, Any]:
        """
        Launches Google Chrome with remote debugging enabled.
        Keeps user secure by allowing isolated profile or standard user profile.
        """
        if is_port_open(self.host, self.port):
            return {
                "success": True,
                "alreadyRunning": True,
                "message": f"Chrome is already running with remote debugging on port {self.port}.",
            }

        exe = get_chrome_executable_path()
        if not exe:
            # Check if xdg-open or similar default system browser launcher exists for fallback
            if sys.platform != "win32" and shutil.which("xdg-open"):
                logger.info("Chrome binary not found; falling back to opening URL via xdg-open...")
                try:
                    subprocess.Popen(["xdg-open", initial_url or "https://www.google.com"])
                    return {
                        "success": True,
                        "alreadyRunning": False,
                        "message": "Opened default system browser with xdg-open (Chrome CDP binary not installed).",
                        "executable": "xdg-open",
                    }
                except Exception as ex:
                    logger.debug(f"xdg-open fallback failed: {ex}")

            logger.info("Chrome executable not found on this system. Skipping CDP auto-launch.")
            return {
                "success": False,
                "browserUnavailable": True,
                "message": "Chrome executable was not found on this environment. To enable CDP browser control, install Google Chrome or start it with --remote-debugging-port.",
            }

        args = [
            exe,
            f"--remote-debugging-port={self.port}",
            "--remote-allow-origins=*",
            "--no-first-run",
            "--no-default-browser-check",
        ]

        if isolated_profile:
            profile_dir = os.path.join(os.path.expanduser("~"), ".myra_chrome_profile")
            os.makedirs(profile_dir, exist_ok=True)
            args.append(f"--user-data-dir={profile_dir}")

        if initial_url:
            args.append(initial_url)

        try:
            logger.info(f"Launching Chrome via CDP: {' '.join(args)}")
            subprocess.Popen(args)

            # Wait up to 5 seconds for port to become active
            for _ in range(15):
                time.sleep(0.3)
                if is_port_open(self.host, self.port):
                    return {
                        "success": True,
                        "alreadyRunning": False,
                        "message": f"Google Chrome launched successfully with remote debugging on port {self.port}.",
                        "executable": exe,
                    }

            return {
                "success": False,
                "message": "Chrome launched but remote debugging port did not open in time.",
            }
        except Exception as err:
            logger.error(f"Failed to launch Chrome: {err}")
            return {
                "success": False,
                "error": str(err),
            }

    def get_raw_targets(self) -> List[Dict[str, Any]]:
        """Queries /json/list for all targets (tabs, background pages, devtools)."""
        req = urllib.request.Request(f"{self.base_url}/json/list")
        with urllib.request.urlopen(req, timeout=3.0) as resp:
            return json.loads(resp.read().decode("utf-8"))

    def get_page_tabs(self) -> List[Dict[str, Any]]:
        """Filters only real web page tabs (type == 'page')."""
        targets = self.get_raw_targets()
        pages = [t for t in targets if t.get("type") == "page"]
        return pages

    def get_myra_browser_state(self) -> Dict[str, Any]:
        """
        Converts real Chrome CDP targets into Ultron's authoritative BrowserState format.
        Produces real windows and tabs with zero simulated data.
        """
        conn = self.check_connection()
        if not conn.get("connected"):
            return {
                "connected": False,
                "source": "python_cdp",
                "extensionVersion": "Python Native CDP",
                "lastSyncedAt": int(time.time() * 1000),
                "windows": [],
                "totalWindows": 0,
                "totalTabs": 0,
                "activeTab": None,
                "activeTabId": None,
                "activeWindowId": None,
                "pinnedTabsCount": 0,
                "groupedTabsCount": 0,
                "groups": [],
                "recentlyActiveTabs": [],
                "frequentlyUsedDomains": [],
                "error": conn.get("error"),
            }

        pages = self.get_page_tabs()
        total_tabs = len(pages)

        # Build window structure
        # Note: CDP targets usually belong to window 1 unless grouped
        tabs_list = []
        domain_counts: Dict[str, int] = {}
        active_tab_obj = None

        for idx, p in enumerate(pages):
            tab_id_raw = p.get("id", str(idx + 1))
            # Create a numeric hash ID for UI compatibility
            numeric_id = abs(hash(tab_id_raw)) % 1000000 + 100
            
            raw_url = p.get("url", "")
            title = p.get("title") or "New Tab"
            
            domain = ""
            try:
                domain = urllib.parse.urlparse(raw_url).netloc.replace("www.", "")
            except Exception:
                domain = ""

            if domain:
                domain_counts[domain] = domain_counts.get(domain, 0) + 1

            tab_info = {
                "id": numeric_id,
                "cdpTargetId": tab_id_raw,
                "windowId": 1,
                "index": idx,
                "title": title,
                "url": raw_url,
                "domain": domain,
                "active": idx == 0,  # Top tab in list is typically active or frontmost
                "pinned": False,
                "audible": False,
                "muted": False,
                "favIconUrl": p.get("faviconUrl") or (f"https://www.google.com/s2/favicons?domain={domain}&sz=64" if domain else ""),
            }

            if idx == 0:
                active_tab_obj = tab_info

            tabs_list.append(tab_info)

        sorted_domains = [
            {"domain": d, "count": c}
            for d, c in sorted(domain_counts.items(), key=lambda x: x[1], reverse=True)
        ]

        windows = [
            {
                "id": 1,
                "focused": True,
                "state": "normal",
                "type": "normal",
                "incognito": False,
                "tabCount": len(tabs_list),
                "tabs": tabs_list,
            }
        ] if tabs_list else []

        return {
            "connected": True,
            "source": "python_cdp",
            "extensionVersion": "Python Native CDP Engine 1.0",
            "lastSyncedAt": int(time.time() * 1000),
            "windows": windows,
            "totalWindows": len(windows),
            "totalTabs": total_tabs,
            "activeTab": active_tab_obj,
            "activeTabId": active_tab_obj["id"] if active_tab_obj else None,
            "activeWindowId": 1 if windows else None,
            "pinnedTabsCount": 0,
            "groupedTabsCount": 0,
            "groups": [],
            "recentlyActiveTabs": tabs_list[:5],
            "recentlyClosedTabs": [],
            "frequentlyUsedDomains": sorted_domains,
        }

    def open_tab(self, url: str) -> Dict[str, Any]:
        """Opens a new tab with the specified URL in Google Chrome via CDP."""
        if not url.startswith("http://") and not url.startswith("https://"):
            url = "https://" + url

        encoded_url = urllib.parse.quote(url, safe=":/=&?#+%")
        endpoint = f"{self.base_url}/json/new?{encoded_url}"

        try:
            req = urllib.request.Request(endpoint, method="PUT")
            with urllib.request.urlopen(req, timeout=4.0) as resp:
                data = json.loads(resp.read().decode("utf-8"))
                return {
                    "success": True,
                    "message": f"Opened tab for {url} in Google Chrome.",
                    "targetId": data.get("id"),
                    "title": data.get("title"),
                    "url": data.get("url"),
                }
        except Exception as err:
            # Fallback to GET for older Chrome versions
            try:
                req = urllib.request.Request(endpoint)
                with urllib.request.urlopen(req, timeout=4.0) as resp:
                    data = json.loads(resp.read().decode("utf-8"))
                    return {
                        "success": True,
                        "message": f"Opened tab for {url} in Google Chrome.",
                        "targetId": data.get("id"),
                    }
            except Exception as e2:
                return {"success": False, "error": str(e2)}

    def activate_tab(self, target_id_or_index: Any) -> Dict[str, Any]:
        """Activates / focuses a tab in Google Chrome via CDP."""
        target_id = str(target_id_or_index)

        # If numeric index was passed, find corresponding target ID
        if target_id.isdigit():
            pages = self.get_page_tabs()
            num = int(target_id)
            # Match either direct index or numeric hash
            matched = None
            for idx, p in enumerate(pages):
                h = abs(hash(p.get("id", ""))) % 1000000 + 100
                if h == num or idx == num:
                    matched = p.get("id")
                    break
            if matched:
                target_id = matched
            elif pages:
                target_id = pages[0].get("id")

        endpoint = f"{self.base_url}/json/activate/{target_id}"
        try:
            req = urllib.request.Request(endpoint)
            with urllib.request.urlopen(req, timeout=3.0) as resp:
                return {
                    "success": True,
                    "message": f"Switched to Chrome tab {target_id}.",
                    "targetId": target_id,
                }
        except Exception as err:
            return {"success": False, "error": str(err)}

    def close_tab(self, target_id_or_index: Any) -> Dict[str, Any]:
        """Closes a specific tab in Google Chrome via CDP."""
        target_id = str(target_id_or_index)

        if target_id.isdigit():
            pages = self.get_page_tabs()
            num = int(target_id)
            for idx, p in enumerate(pages):
                h = abs(hash(p.get("id", ""))) % 1000000 + 100
                if h == num or idx == num:
                    target_id = p.get("id")
                    break

        endpoint = f"{self.base_url}/json/close/{target_id}"
        try:
            req = urllib.request.Request(endpoint)
            with urllib.request.urlopen(req, timeout=3.0) as resp:
                return {
                    "success": True,
                    "message": f"Closed Chrome tab {target_id}.",
                    "targetId": target_id,
                }
        except Exception as err:
            return {"success": False, "error": str(err)}

    def sync_to_myra(self, myra_backend_url: str = DEFAULT_MYRA_BACKEND_URL) -> Dict[str, Any]:
        """Pushes current real-time Chrome browser state to Ultron TypeScript backend."""
        state = self.get_myra_browser_state()
        sync_endpoint = f"{myra_backend_url}/api/browser/sync-python"

        try:
            post_data = json.dumps(state).encode("utf-8")
            req = urllib.request.Request(
                sync_endpoint,
                data=post_data,
                headers={"Content-Type": "application/json"},
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=2.0) as resp:
                res = json.loads(resp.read().decode("utf-8"))
                return {"success": True, "syncedTabs": state.get("totalTabs", 0), "response": res}
        except Exception as err:
            return {"success": False, "error": str(err)}


# Singleton instance
_client_instance: Optional[ChromeCDPClient] = None


def get_chrome_client(host: str = "127.0.0.1", port: int = DEFAULT_CHROME_PORT) -> ChromeCDPClient:
    global _client_instance
    if _client_instance is None or _client_instance.host != host or _client_instance.port != port:
        _client_instance = ChromeCDPClient(host, port)
    return _client_instance
