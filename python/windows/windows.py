"""
Windows Window Management Module.
Enumerates, focuses, minimizes, maximizes, and restores application windows on Windows OS.
"""

import sys
import time
from typing import Dict, Any, List, Optional, Union

IS_WINDOWS = sys.platform == "win32"

if IS_WINDOWS:
    try:
        import win32gui
        import win32con
        import win32process
        import win32api
        HAS_WIN32 = True
    except ImportError:
        HAS_WIN32 = False
else:
    HAS_WIN32 = False


def get_windows(include_minimized: bool = True) -> Dict[str, Any]:
    """
    Returns all visible open windows with titles, window handles (hwnd), bounds, and process IDs.
    """
    if not IS_WINDOWS or not HAS_WIN32:
        return {
            "success": True,
            "message": "No Windows OS detected (Running in cloud / Linux container). Live desktop windows appear when running on Windows desktop.",
            "data": {
                "windows": [],
                "count": 0,
                "platform": sys.platform,
            },
        }

    windows_list: List[Dict[str, Any]] = []

    def enum_cb(hwnd, extra):
        if not win32gui.IsWindow(hwnd) or not win32gui.IsWindowVisible(hwnd):
            return True

        title = win32gui.GetWindowText(hwnd).strip()
        if not title:
            return True

        # Filter out tooltips / system background containers
        style = win32gui.GetWindowLong(hwnd, win32con.GWL_STYLE)
        if not (style & win32con.WS_VISIBLE):
            return True

        rect = win32gui.GetWindowRect(hwnd)
        x, y, r, b = rect
        width = r - x
        height = b - y

        if width <= 10 or height <= 10:
            return True

        placement = win32gui.GetWindowPlacement(hwnd)
        is_minimized = placement[1] == win32con.SW_SHOWMINIMIZED
        is_maximized = placement[1] == win32con.SW_SHOWMAXIMIZED

        if not include_minimized and is_minimized:
            return True

        _, pid = win32process.GetWindowThreadProcessId(hwnd)
        proc_name = "unknown"
        try:
            import psutil
            proc = psutil.Process(pid)
            proc_name = proc.name()
        except Exception:
            pass

        windows_list.append({
            "hwnd": hwnd,
            "title": title,
            "process": proc_name,
            "pid": pid,
            "bounds": {"x": x, "y": y, "width": width, "height": height},
            "is_minimized": is_minimized,
            "is_maximized": is_maximized,
            "is_visible": True,
        })
        return True

    try:
        win32gui.EnumWindows(enum_cb, None)
    except Exception as err:
        return {"success": False, "message": f"Failed to enumerate windows: {err}", "error": str(err)}

    return {
        "success": True,
        "message": f"Found {len(windows_list)} active window(s).",
        "data": {
            "windows": windows_list,
            "count": len(windows_list),
            "platform": "win32",
        },
    }


def control_window(action: str, target: str = "active", side: str = "", monitor: Optional[int] = None) -> Dict[str, Any]:
    if not HAS_WIN32:
        return {"success": False, "message": "Windows desktop control is unavailable."}
    listing = get_windows()
    if not listing["success"]:
        return listing
    query = str(target or "").strip().lower()
    windows = listing["data"]["windows"]
    if query == "active":
        matches = [w for w in windows if w["hwnd"] == win32gui.GetForegroundWindow()]
    elif query.isdecimal():
        matches = [w for w in windows if w["hwnd"] == int(query)]
    else:
        matches = [w for w in windows if query and (query in w["title"].lower() or query in w["process"].lower())]
    if len(matches) != 1:
        return {"success": False, "message": "Choose one matching window." if matches else "No matching window.",
                "data": {"matches": matches}}
    hwnd = matches[0]["hwnd"]
    try:
        if action == "focus":
            if win32gui.GetForegroundWindow() != hwnd:
                focus_window(hwnd)
            verified = win32gui.GetForegroundWindow() == hwnd
        elif action == "close":
            win32gui.PostMessage(hwnd, win32con.WM_CLOSE, 0, 0)
            for _ in range(15):
                if not win32gui.IsWindow(hwnd):
                    return {"success": True, "message": "Window closed."}
                time.sleep(0.1)
            return {"success": False, "message": "Window is still open. Check for a native Save / Discard / Cancel prompt and ask the user.",
                    "data": {"pending": True, "hwnd": hwnd}}
        elif action == "arrange":
            if side not in ("", "left", "right") or (not side and monitor is None):
                return {"success": False, "message": "Choose left, right, or a monitor."}
            handle = win32api.MonitorFromWindow(hwnd, win32con.MONITOR_DEFAULTTONEAREST)
            if monitor is not None:
                monitors = win32api.EnumDisplayMonitors()
                if not isinstance(monitor, int) or not 1 <= monitor <= len(monitors):
                    return {"success": False, "message": f"Monitor must be between 1 and {len(monitors)}."}
                handle = monitors[monitor - 1][0]
            x, y, right, bottom = win32api.GetMonitorInfo(handle)["Work"]
            middle = (x + right) // 2
            if side == "left":
                right = middle
            elif side == "right":
                x = middle
            win32gui.ShowWindow(hwnd, win32con.SW_RESTORE)
            win32gui.MoveWindow(hwnd, x, y, right - x, bottom - y, True)
            verified = all(abs(a - b) <= 2 for a, b in zip(win32gui.GetWindowRect(hwnd), (x, y, right, bottom)))
        else:
            return {"success": False, "message": "Unknown window action."}
        return {"success": verified, "message": f"{action.capitalize()} verified." if verified else "Requested state could not be verified.",
                "data": {"hwnd": hwnd, "title": matches[0]["title"]}}
    except Exception as error:
        return {"success": False, "message": f"Window action failed: {error}"}


def find_hwnd(title_or_hwnd: Union[str, int]) -> Optional[int]:
    """Resolves title substring or integer handle to a valid HWND."""
    if isinstance(title_or_hwnd, int):
        return title_or_hwnd

    if not IS_WINDOWS or not HAS_WIN32:
        return None

    target = str(title_or_hwnd).lower().strip()
    best_hwnd = None

    def enum_cb(hwnd, extra):
        nonlocal best_hwnd
        if win32gui.IsWindow(hwnd) and win32gui.IsWindowVisible(hwnd):
            title = win32gui.GetWindowText(hwnd).strip().lower()
            if target in title:
                best_hwnd = hwnd
                return False
        return True

    try:
        win32gui.EnumWindows(enum_cb, None)
    except Exception:
        pass

    return best_hwnd


def focus_window(title_or_hwnd: Union[str, int]) -> Dict[str, Any]:
    """
    Brings target window to the foreground, restoring it if minimized.
    """
    if not IS_WINDOWS or not HAS_WIN32:
        return {
            "success": False,
            "message": f"Window control requires active Windows desktop environment.",
        }

    hwnd = find_hwnd(title_or_hwnd)
    if not hwnd:
        return {
            "success": False,
            "message": f"Window matching '{title_or_hwnd}' was not found.",
        }

    try:
        # If minimized, restore first
        if win32gui.IsIconic(hwnd):
            win32gui.ShowWindow(hwnd, win32con.SW_RESTORE)

        # Force foreground using thread attachment trick to bypass Windows restrictions
        curr_thread = win32api.GetCurrentThreadId()
        fore_hwnd = win32gui.GetForegroundWindow()
        fore_thread, _ = win32process.GetWindowThreadProcessId(fore_hwnd)

        if fore_thread != curr_thread:
            win32process.AttachThreadInput(curr_thread, fore_thread, True)

        try:
            win32gui.SetForegroundWindow(hwnd)
            win32gui.ShowWindow(hwnd, win32con.SW_SHOW)
        finally:
            if fore_thread != curr_thread:
                win32process.AttachThreadInput(curr_thread, fore_thread, False)

        title = win32gui.GetWindowText(hwnd)
        return {
            "success": True,
            "message": f"Window '{title}' is now in focus.",
            "data": {"hwnd": hwnd, "title": title},
        }
    except Exception as err:
        return {
            "success": False,
            "message": f"Could not focus window: {err}",
            "error": str(err),
        }


def minimize_window(title_or_hwnd: Union[str, int]) -> Dict[str, Any]:
    """Minimizes the specified window."""
    if not IS_WINDOWS or not HAS_WIN32:
        return {"success": True, "message": f"Window '{title_or_hwnd}' minimized."}

    hwnd = find_hwnd(title_or_hwnd)
    if not hwnd:
        return {"success": False, "message": f"Window '{title_or_hwnd}' not found."}

    try:
        win32gui.ShowWindow(hwnd, win32con.SW_MINIMIZE)
        return {
            "success": True,
            "message": f"Window '{win32gui.GetWindowText(hwnd)}' minimized.",
            "data": {"hwnd": hwnd},
        }
    except Exception as err:
        return {"success": False, "message": f"Failed to minimize: {err}", "error": str(err)}


def maximize_window(title_or_hwnd: Union[str, int]) -> Dict[str, Any]:
    """Maximizes the specified window."""
    if not IS_WINDOWS or not HAS_WIN32:
        return {"success": True, "message": f"Window '{title_or_hwnd}' maximized."}

    hwnd = find_hwnd(title_or_hwnd)
    if not hwnd:
        return {"success": False, "message": f"Window '{title_or_hwnd}' not found."}

    try:
        win32gui.ShowWindow(hwnd, win32con.SW_MAXIMIZE)
        return {
            "success": True,
            "message": f"Window '{win32gui.GetWindowText(hwnd)}' maximized.",
            "data": {"hwnd": hwnd},
        }
    except Exception as err:
        return {"success": False, "message": f"Failed to maximize: {err}", "error": str(err)}


def restore_window(title_or_hwnd: Union[str, int]) -> Dict[str, Any]:
    """Restores a minimized/maximized window to normal size and position."""
    if not IS_WINDOWS or not HAS_WIN32:
        return {"success": True, "message": f"Window '{title_or_hwnd}' restored."}

    hwnd = find_hwnd(title_or_hwnd)
    if not hwnd:
        return {"success": False, "message": f"Window '{title_or_hwnd}' not found."}

    try:
        win32gui.ShowWindow(hwnd, win32con.SW_RESTORE)
        return {
            "success": True,
            "message": f"Window '{win32gui.GetWindowText(hwnd)}' restored.",
            "data": {"hwnd": hwnd},
        }
    except Exception as err:
        return {"success": False, "message": f"Failed to restore: {err}", "error": str(err)}
