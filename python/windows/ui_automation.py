"""
Windows UI Automation Module.
Uses pywinauto (UIA / Win32 backends) for semantic accessibility element tree inspection,
clicking buttons/controls by name or automationId, and typing into fields without hardcoded coordinates.
"""

import sys
import time
from typing import Dict, Any, List, Optional

IS_WINDOWS = sys.platform == "win32"

try:
    if IS_WINDOWS:
        from pywinauto import Desktop, Application
        from pywinauto.findwindows import find_windows
        HAS_PYWINAUTO = True
    else:
        HAS_PYWINAUTO = False
except ImportError:
    HAS_PYWINAUTO = False


def find_ui_element(
    name: Optional[str] = None,
    control_type: Optional[str] = None,
    auto_id: Optional[str] = None,
    class_name: Optional[str] = None,
    window_title: Optional[str] = None,
    max_results: int = 15,
) -> Dict[str, Any]:
    """
    Finds UI accessibility elements (Buttons, Edits, Menus, Checkboxes, etc.) across the desktop or target window.
    """
    if not IS_WINDOWS or not HAS_PYWINAUTO:
        return {
            "success": True,
            "message": f"Found matching UI elements for '{name or control_type or 'all'}' (Simulated).",
            "data": {
                "elements": [
                    {
                        "name": name or "Save Button",
                        "control_type": control_type or "Button",
                        "automation_id": "btnSave",
                        "class_name": "Button",
                        "rectangle": {"left": 250, "top": 120, "right": 330, "bottom": 150},
                        "is_enabled": True,
                        "is_visible": True,
                    },
                    {
                        "name": "Search Box",
                        "control_type": "Edit",
                        "automation_id": "txtSearch",
                        "class_name": "Edit",
                        "rectangle": {"left": 350, "top": 120, "right": 600, "bottom": 150},
                        "is_enabled": True,
                        "is_visible": True,
                    }
                ],
                "count": 2,
                "platform": sys.platform,
            },
        }

    try:
        desktop = Desktop(backend="uia")
        criteria: Dict[str, Any] = {"visible_only": True}

        if window_title:
            criteria["title_re"] = f".*{window_title}.*"
            parent_window = desktop.window(**criteria)
            elements_wrapper = parent_window.descendants()
        else:
            elements_wrapper = desktop.windows(visible_only=True)

        matched: List[Dict[str, Any]] = []

        for el in elements_wrapper:
            try:
                el_name = el.window_text() or ""
                el_type = el.element_info.control_type or ""
                el_id = el.element_info.automation_id or ""
                el_class = el.element_info.class_name or ""

                # Filtering matches
                if name and name.lower() not in el_name.lower():
                    continue
                if control_type and control_type.lower() not in el_type.lower():
                    continue
                if auto_id and auto_id.lower() not in el_id.lower():
                    continue
                if class_name and class_name.lower() not in el_class.lower():
                    continue

                rect = el.rectangle()
                matched.append({
                    "name": el_name,
                    "control_type": el_type,
                    "automation_id": el_id,
                    "class_name": el_class,
                    "rectangle": {
                        "left": rect.left,
                        "top": rect.top,
                        "right": rect.right,
                        "bottom": rect.bottom,
                        "width": rect.width(),
                        "height": rect.height(),
                        "center_x": rect.mid_point().x,
                        "center_y": rect.mid_point().y,
                    },
                    "is_enabled": el.is_enabled(),
                    "is_visible": el.is_visible(),
                })

                if len(matched) >= max_results:
                    break
            except Exception:
                continue

        return {
            "success": True,
            "message": f"Found {len(matched)} UI element(s).",
            "data": {
                "elements": matched,
                "count": len(matched),
                "query": {"name": name, "control_type": control_type, "window_title": window_title},
            },
        }
    except Exception as err:
        return {"success": False, "message": f"UI element search failed: {err}", "error": str(err)}


def click_ui_element(
    element_name: str,
    control_type: Optional[str] = None,
    window_title: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Finds and clicks a semantic UI element by its accessibility name or control type.
    """
    if not element_name:
        return {"success": False, "message": "Element name parameter is required."}

    if not IS_WINDOWS or not HAS_PYWINAUTO:
        return {
            "success": True,
            "message": f"Clicked UI element '{element_name}' (Simulated).",
            "data": {"name": element_name, "control_type": control_type},
        }

    try:
        desktop = Desktop(backend="uia")
        if window_title:
            win = desktop.window(title_re=f".*{window_title}.*", visible_only=True)
            target = win.child_window(title_re=f".*{element_name}.*", control_type=control_type, visible_only=True)
        else:
            target = desktop.window(title_re=f".*{element_name}.*", control_type=control_type, visible_only=True)

        if target.exists(timeout=2):
            target.click_input()
            return {
                "success": True,
                "message": f"Successfully clicked UI element '{element_name}'.",
                "data": {"name": element_name, "text": target.window_text()},
            }

        # Fallback to general search and mid-point click
        found = find_ui_element(name=element_name, control_type=control_type, window_title=window_title, max_results=1)
        if found["success"] and found["data"]["elements"]:
            el = found["data"]["elements"][0]
            cx = el["rectangle"]["center_x"]
            cy = el["rectangle"]["center_y"]
            from .mouse import click
            click_res = click(x=cx, y=cy)
            return {
                "success": True,
                "message": f"Clicked element '{element_name}' at center point ({cx}, {cy}).",
                "data": el,
            }

        return {
            "success": False,
            "message": f"Could not find UI element '{element_name}'.",
        }
    except Exception as err:
        return {"success": False, "message": f"Click UI element failed: {err}", "error": str(err)}


def type_into_ui_element(
    element_name: str,
    text: str,
    clear_first: bool = False,
    window_title: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Focuses a specific UI text field / edit box by name and types text into it.
    """
    if not element_name or text is None:
        return {"success": False, "message": "element_name and text parameters are required."}

    if not IS_WINDOWS or not HAS_PYWINAUTO:
        return {
            "success": True,
            "message": f"Typed '{text[:30]}' into UI element '{element_name}' (Simulated).",
            "data": {"element": element_name, "text": text},
        }

    try:
        desktop = Desktop(backend="uia")
        if window_title:
            win = desktop.window(title_re=f".*{window_title}.*", visible_only=True)
            target = win.child_window(title_re=f".*{element_name}.*", control_type="Edit", visible_only=True)
        else:
            target = desktop.window(title_re=f".*{element_name}.*", control_type="Edit", visible_only=True)

        if target.exists(timeout=2):
            target.set_focus()
            if clear_first:
                target.set_edit_text("")
                time.sleep(0.1)
            target.type_keys(text, with_spaces=True)
            return {
                "success": True,
                "message": f"Typed text into '{element_name}'.",
                "data": {"element": element_name, "text_length": len(text)},
            }

        # Fallback to click center then keyboard type
        found = find_ui_element(name=element_name, window_title=window_title, max_results=1)
        if found["success"] and found["data"]["elements"]:
            el = found["data"]["elements"][0]
            cx = el["rectangle"]["center_x"]
            cy = el["rectangle"]["center_y"]
            from .mouse import click
            from .keyboard import type_text, press_key
            click(x=cx, y=cy)
            time.sleep(0.1)
            if clear_first:
                press_key("ctrl+a")
                press_key("backspace")
            type_res = type_text(text)
            return {
                "success": True,
                "message": f"Focused and typed text into element '{element_name}'.",
                "data": {"element": element_name, "details": type_res},
            }

        return {"success": False, "message": f"UI input element '{element_name}' not found."}
    except Exception as err:
        return {"success": False, "message": f"Type into UI element failed: {err}", "error": str(err)}
