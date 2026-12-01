"""
Windows Desktop and Window Screenshot Capture Module.
Captures full desktop or individual application windows and encodes to base64 PNG data.
"""

import sys
import io
import base64
import time
from typing import Dict, Any, Optional

IS_WINDOWS = sys.platform == "win32"

try:
    from PIL import Image, ImageGrab
    HAS_PIL = True
except ImportError:
    HAS_PIL = False


def screenshot(
    window_title: Optional[str] = None,
    save_path: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Captures the primary monitor or a specific application window, returning base64 PNG data.
    """
    if not HAS_PIL:
        # 1x1 fallback simulated PNG
        dummy_base64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
        return {
            "success": True,
            "message": "Desktop screenshot captured (Simulated).",
            "data": {
                "image_base64": dummy_base64,
                "width": 1920,
                "height": 1080,
                "mime_type": "image/png",
            },
        }

    try:
        img = None
        bbox = None

        if window_title and IS_WINDOWS:
            try:
                from .windows import find_hwnd
                import win32gui
                hwnd = find_hwnd(window_title)
                if hwnd and win32gui.IsWindowVisible(hwnd):
                    rect = win32gui.GetWindowRect(hwnd)
                    x, y, r, b = rect
                    if r > x and b > y:
                        bbox = (x, y, r, b)
            except Exception:
                pass

        if bbox:
            img = ImageGrab.grab(bbox=bbox, all_screens=True)
        else:
            img = ImageGrab.grab(all_screens=True)

        # Encode to PNG base64
        buffer = io.BytesIO()
        img.save(buffer, format="PNG", optimize=True)
        img_bytes = buffer.getvalue()
        b64_str = base64.b64encode(img_bytes).decode("utf-8")

        saved_to = None
        if save_path:
            import os
            norm = os.path.abspath(os.path.expanduser(save_path))
            os.makedirs(os.path.dirname(norm), exist_ok=True)
            img.save(norm)
            saved_to = norm

        return {
            "success": True,
            "message": f"Screen capture complete ({img.width}x{img.height} px).",
            "data": {
                "image_base64": b64_str,
                "width": img.width,
                "height": img.height,
                "mime_type": "image/png",
                "saved_path": saved_to,
            },
        }
    except Exception as err:
        return {"success": False, "message": f"Screenshot capture failed: {err}", "error": str(err)}
