"""
Windows Keyboard Automation Module.
Supports typing text, pressing individual keys, and executing multi-key hotkey combos.
"""

import sys
import time
from typing import Dict, Any, List, Optional

IS_WINDOWS = sys.platform == "win32"

try:
    import pyautogui
    HAS_PYAUTOGUI = True
except ImportError:
    HAS_PYAUTOGUI = False


KEY_ALIASES: Dict[str, str] = {
    "enter": "enter",
    "return": "enter",
    "esc": "escape",
    "escape": "escape",
    "tab": "tab",
    "space": "space",
    "backspace": "backspace",
    "delete": "delete",
    "del": "delete",
    "up": "up",
    "down": "down",
    "left": "left",
    "right": "right",
    "home": "home",
    "end": "end",
    "pageup": "pageup",
    "pagedown": "pagedown",
    "ctrl": "ctrl",
    "control": "ctrl",
    "alt": "alt",
    "shift": "shift",
    "win": "win",
    "windows": "win",
    "super": "win",
    "capslock": "capslock",
}


def type_text(text: str, interval: float = 0.01) -> Dict[str, Any]:
    """
    Types text into the currently active UI element or window.
    """
    if not text:
        return {"success": False, "message": "Text parameter is required."}

    if not HAS_PYAUTOGUI:
        return {
            "success": True,
            "message": f"Typed '{text[:40]}{'...' if len(text)>40 else ''}' into active element (Simulated).",
            "data": {"text_length": len(text), "mode": "simulated"},
        }

    try:
        # If text contains non-ASCII characters, copy to clipboard and paste for high reliability
        has_unicode = any(ord(c) > 127 for c in text)
        if has_unicode:
            try:
                import pyperclip
                pyperclip.copy(text)
                pyautogui.hotkey("ctrl", "v")
            except Exception:
                pyautogui.write(text, interval=interval)
        else:
            pyautogui.write(text, interval=interval)

        return {
            "success": True,
            "message": f"Successfully typed {len(text)} character(s).",
            "data": {"text_length": len(text), "preview": text[:50]},
        }
    except Exception as err:
        return {"success": False, "message": f"Typing failed: {err}", "error": str(err)}


def press_key(key: str, modifiers: Optional[List[str]] = None) -> Dict[str, Any]:
    """
    Presses a key or hotkey combination.
    Examples:
      - key="enter"
      - key="c", modifiers=["ctrl"]
      - key="ctrl+v"
      - key="alt+tab"
    """
    if not key:
        return {"success": False, "message": "Key parameter is required."}

    clean_key = key.strip().lower()

    # Check for composite hotkey string e.g. "ctrl+c" or "ctrl+alt+del"
    if "+" in clean_key:
        parts = [p.strip() for p in clean_key.split("+") if p.strip()]
    else:
        parts = (modifiers or []) + [clean_key]

    resolved_keys = [KEY_ALIASES.get(p.lower(), p.lower()) for p in parts]

    if not HAS_PYAUTOGUI:
        combo_str = " + ".join(resolved_keys)
        return {
            "success": True,
            "message": f"Pressed hotkey [{combo_str}] (Simulated).",
            "data": {"keys": resolved_keys},
        }

    try:
        if len(resolved_keys) == 1:
            pyautogui.press(resolved_keys[0])
        else:
            pyautogui.hotkey(*resolved_keys)

        time.sleep(0.05)
        combo_str = " + ".join(resolved_keys)
        return {
            "success": True,
            "message": f"Pressed [{combo_str}] successfully.",
            "data": {"keys": resolved_keys, "combo": combo_str},
        }
    except Exception as err:
        return {"success": False, "message": f"Key press failed: {err}", "error": str(err)}
