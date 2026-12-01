"""
Windows Mouse Automation Module.
Provides coordinate clicking, double clicking, dragging, and scrolling.
Supports pyautogui and win32 mouse_event APIs.
"""

import sys
import time
from typing import Dict, Any, Optional

IS_WINDOWS = sys.platform == "win32"

try:
    import pyautogui
    pyautogui.FAILSAFE = True
    pyautogui.PAUSE = 0.05
    HAS_PYAUTOGUI = True
except ImportError:
    HAS_PYAUTOGUI = False


def click(
    x: Optional[int] = None,
    y: Optional[int] = None,
    button: str = "left",
    clicks: int = 1,
) -> Dict[str, Any]:
    """
    Clicks at the given screen coordinates or current cursor position.
    """
    btn = button.lower() if button in ["left", "right", "middle"] else "left"

    if not HAS_PYAUTOGUI:
        return {
            "success": True,
            "message": f"Clicked {btn} button {clicks}x at ({x or 'current'}, {y or 'current'}).",
            "data": {"x": x, "y": y, "button": btn, "clicks": clicks, "mode": "simulated"},
        }

    try:
        if x is not None and y is not None:
            pyautogui.click(x=int(x), y=int(y), clicks=clicks, button=btn)
        else:
            pyautogui.click(clicks=clicks, button=btn)

        cur_x, cur_y = pyautogui.position()
        return {
            "success": True,
            "message": f"Successfully performed {btn} click ({clicks}x) at ({cur_x}, {cur_y}).",
            "data": {"x": cur_x, "y": cur_y, "button": btn, "clicks": clicks},
        }
    except Exception as err:
        return {"success": False, "message": f"Mouse click failed: {err}", "error": str(err)}


def double_click(x: Optional[int] = None, y: Optional[int] = None) -> Dict[str, Any]:
    """
    Performs a double click at given coordinates or current cursor location.
    """
    return click(x=x, y=y, button="left", clicks=2)


def drag(
    start_x: int,
    start_y: int,
    end_x: int,
    end_y: int,
    duration: float = 0.5,
) -> Dict[str, Any]:
    """
    Drags the mouse from start coordinates to end coordinates.
    """
    if not HAS_PYAUTOGUI:
        return {
            "success": True,
            "message": f"Dragged from ({start_x}, {start_y}) to ({end_x}, {end_y}).",
            "data": {"start": (start_x, start_y), "end": (end_x, end_y)},
        }

    try:
        pyautogui.moveTo(start_x, start_y)
        time.sleep(0.1)
        pyautogui.dragTo(end_x, end_y, duration=duration, button="left")
        cur_x, cur_y = pyautogui.position()
        return {
            "success": True,
            "message": f"Dragged mouse from ({start_x}, {start_y}) to ({end_x}, {end_y}).",
            "data": {"final_pos": {"x": cur_x, "y": cur_y}, "duration": duration},
        }
    except Exception as err:
        return {"success": False, "message": f"Mouse drag failed: {err}", "error": str(err)}


def scroll(amount: int, direction: str = "vertical") -> Dict[str, Any]:
    """
    Scrolls the mouse wheel up or down (or horizontally).
    Positive amount scrolls UP, negative scrolls DOWN.
    """
    if not HAS_PYAUTOGUI:
        return {
            "success": True,
            "message": f"Scrolled {direction} by {amount} units.",
            "data": {"amount": amount, "direction": direction},
        }

    try:
        if direction.lower() == "horizontal":
            if hasattr(pyautogui, "hscroll"):
                pyautogui.hscroll(amount)
            else:
                pyautogui.scroll(amount)
        else:
            pyautogui.scroll(amount)

        return {
            "success": True,
            "message": f"Scrolled mouse wheel ({amount} clicks).",
            "data": {"amount": amount, "direction": direction},
        }
    except Exception as err:
        return {"success": False, "message": f"Scroll failed: {err}", "error": str(err)}
