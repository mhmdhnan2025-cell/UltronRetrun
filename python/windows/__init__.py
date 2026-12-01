"""
Windows Automation Package for Ultron AI Assistant.
Provides semantic UI automation, window management, process inspection,
file operations, mouse/keyboard input, and system control.
"""

from .apps import open_app, close_app
from .windows import (
    control_window,
    get_windows,
    focus_window,
    minimize_window,
    maximize_window,
    restore_window,
)
from .mouse import click, double_click, drag, scroll
from .keyboard import type_text, press_key
from .screenshots import screenshot
from .ui_automation import find_ui_element, click_ui_element, type_into_ui_element
from .processes import get_processes, kill_process
from .files import (
    open_file,
    open_folder,
    create_folder,
    move_file,
    copy_file,
    rename_file,
    delete_file,
)
from .system import (
    system_info,
    volume_control,
    lock_windows,
    shutdown_windows,
    restart_windows,
    run_command,
)

__all__ = [
    "open_app",
    "close_app",
    "get_windows",
    "focus_window",
    "minimize_window",
    "maximize_window",
    "restore_window",
    "click",
    "double_click",
    "drag",
    "scroll",
    "type_text",
    "press_key",
    "screenshot",
    "find_ui_element",
    "click_ui_element",
    "type_into_ui_element",
    "get_processes",
    "kill_process",
    "open_file",
    "open_folder",
    "create_folder",
    "move_file",
    "copy_file",
    "rename_file",
    "delete_file",
    "system_info",
    "volume_control",
    "lock_windows",
    "shutdown_windows",
    "restart_windows",
    "run_command",
]
from .app_catalog import list_installed_apps
from .apps import app_window_matches
