"""
Localhost Python Windows Automation API Server.
Binds strictly to 127.0.0.1 and dispatches structured tool execution requests
from the TypeScript Agent / Electron desktop app to native Windows APIs.
"""

import os
import sys
import json
import time
import logging
import threading
from typing import Dict, Any, Optional

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] [WINDOWS_BACKEND] %(message)s",
    datefmt="%H:%M:%S",
)
logger = logging.getLogger("windows_automation")

# Import windows automation modules
try:
    from windows import (
        open_app,
        app_window_matches,
        list_installed_apps,
        get_windows,
        control_window,
        focus_window,
        minimize_window,
        maximize_window,
        restore_window,
        click,
        double_click,
        drag,
        scroll,
        type_text,
        press_key,
        screenshot,
        find_ui_element,
        click_ui_element,
        type_into_ui_element,
        get_processes,
        kill_process,
        open_file,
        open_folder,
        create_folder,
        move_file,
        copy_file,
        rename_file,
        delete_file,
        system_info,
        volume_control,
        lock_windows,
        shutdown_windows,
        restart_windows,
        run_command,
    )
except (ImportError, ValueError):
    from .windows import (
        open_app,
        app_window_matches,
        list_installed_apps,
        get_windows,
        control_window,
        focus_window,
        minimize_window,
        maximize_window,
        restore_window,
        click,
        double_click,
        drag,
        scroll,
        type_text,
        press_key,
        screenshot,
        find_ui_element,
        click_ui_element,
        type_into_ui_element,
        get_processes,
        kill_process,
        open_file,
        open_folder,
        create_folder,
        move_file,
        copy_file,
        rename_file,
        delete_file,
        system_info,
        volume_control,
        lock_windows,
        shutdown_windows,
        restart_windows,
        run_command,
    )

try:
    from chrome_cdp import get_chrome_client
except ImportError:
    try:
        from .chrome_cdp import get_chrome_client
    except ImportError:
        get_chrome_client = None

# Registry of all dispatchable tool handlers
def open_or_focus(args):
    target = args.get("app") or args.get("appName")
    if not isinstance(target, str) or not target.strip() or target.strip().lower() == "active":
        return {"success": False, "message": "Specify the application to open."}
    if not args.get("args"):
        matches = app_window_matches(target, get_windows().get("data", {}).get("windows", []))
        if matches:
            focused = control_window("focus", str(matches[0]["hwnd"]))
            if focused["success"]:
                return focused
    launched = open_app(target, args.get("args"), args.get("working_dir"))
    if not launched["success"]:
        return launched
    launch_target = launched.get("data", {}).get("app") or target
    for _ in range(8):
        pid = launched.get("data", {}).get("pid")
        windows = get_windows().get("data", {}).get("windows", [])
        if (pid and any(window["pid"] == pid for window in windows)) or (
            not args.get("args") and app_window_matches(launch_target, windows)
        ):
            return {**launched, "message": f"Opened {launch_target}; its window was verified.",
                    "data": {**launched.get("data", {}), "windowVerified": True}}
        time.sleep(0.2)
    return {**launched, "message": "Windows accepted the launch request; a visible window has not appeared yet or the app runs in the background.",
            "data": {**launched.get("data", {}), "windowVerified": False}}


TOOL_REGISTRY = {
    "open_app": open_or_focus,
    "windows_open_app": open_or_focus,
    "list_installed_apps": lambda args: list_installed_apps(args.get("query") or "", bool(args.get("refresh"))),
    "window_control": lambda args: control_window(args.get("action"), args.get("target", "active"), args.get("side", ""), args.get("monitor")),
    "close_app": lambda args: control_window("close", args.get("app") or args.get("appName") or ""),
    "windows_close_app": lambda args: control_window("close", args.get("app") or args.get("appName") or ""),
    "get_windows": lambda args: get_windows(args.get("include_minimized", True)),
    "windows_get_windows": lambda args: get_windows(args.get("include_minimized", True)),
    "focus_window": lambda args: focus_window(args.get("target") or args.get("title") or args.get("hwnd")),
    "windows_focus_window": lambda args: focus_window(args.get("target") or args.get("title") or args.get("hwnd")),
    "minimize_window": lambda args: minimize_window(args.get("target") or args.get("title") or args.get("hwnd")),
    "windows_minimize_window": lambda args: minimize_window(args.get("target") or args.get("title") or args.get("hwnd")),
    "maximize_window": lambda args: maximize_window(args.get("target") or args.get("title") or args.get("hwnd")),
    "windows_maximize_window": lambda args: maximize_window(args.get("target") or args.get("title") or args.get("hwnd")),
    "restore_window": lambda args: restore_window(args.get("target") or args.get("title") or args.get("hwnd")),
    "windows_restore_window": lambda args: restore_window(args.get("target") or args.get("title") or args.get("hwnd")),
    "click": lambda args: click(args.get("x"), args.get("y"), args.get("button", "left"), args.get("clicks", 1)),
    "windows_click": lambda args: click(args.get("x"), args.get("y"), args.get("button", "left"), args.get("clicks", 1)),
    "double_click": lambda args: double_click(args.get("x"), args.get("y")),
    "windows_double_click": lambda args: double_click(args.get("x"), args.get("y")),
    "drag": lambda args: drag(args.get("start_x", 0), args.get("start_y", 0), args.get("end_x", 0), args.get("end_y", 0), args.get("duration", 0.5)),
    "windows_drag": lambda args: drag(args.get("start_x", 0), args.get("start_y", 0), args.get("end_x", 0), args.get("end_y", 0), args.get("duration", 0.5)),
    "scroll": lambda args: scroll(args.get("amount", 3), args.get("direction", "vertical")),
    "windows_scroll": lambda args: scroll(args.get("amount", 3), args.get("direction", "vertical")),
    "type_text": lambda args: type_text(args.get("text", ""), args.get("interval", 0.01)),
    "windows_type_text": lambda args: type_text(args.get("text", ""), args.get("interval", 0.01)),
    "press_key": lambda args: press_key(args.get("key", ""), args.get("modifiers")),
    "windows_press_key": lambda args: press_key(args.get("key", ""), args.get("modifiers")),
    "screenshot": lambda args: screenshot(args.get("window_title"), args.get("save_path")),
    "windows_screenshot": lambda args: screenshot(args.get("window_title"), args.get("save_path")),
    "find_ui_element": lambda args: find_ui_element(args.get("name"), args.get("control_type"), args.get("auto_id"), args.get("class_name"), args.get("window_title"), args.get("max_results", 15)),
    "windows_find_ui_element": lambda args: find_ui_element(args.get("name"), args.get("control_type"), args.get("auto_id"), args.get("class_name"), args.get("window_title"), args.get("max_results", 15)),
    "click_ui_element": lambda args: click_ui_element(args.get("element_name") or args.get("target", ""), args.get("control_type"), args.get("window_title")),
    "windows_click_ui_element": lambda args: click_ui_element(args.get("element_name") or args.get("target", ""), args.get("control_type"), args.get("window_title")),
    "type_into_ui_element": lambda args: type_into_ui_element(args.get("element_name") or args.get("target", ""), args.get("text", ""), args.get("clear_first", False), args.get("window_title")),
    "windows_type_into_ui_element": lambda args: type_into_ui_element(args.get("element_name") or args.get("target", ""), args.get("text", ""), args.get("clear_first", False), args.get("window_title")),
    "get_processes": lambda args: get_processes(args.get("limit", 50), args.get("sort_by", "memory")),
    "windows_get_processes": lambda args: get_processes(args.get("limit", 50), args.get("sort_by", "memory")),
    "kill_process": lambda args: kill_process(args.get("pid") or args.get("name") or args.get("pid_or_name"), args.get("confirm", False)),
    "windows_kill_process": lambda args: kill_process(args.get("pid") or args.get("name") or args.get("pid_or_name"), args.get("confirm", False)),
    "open_file": lambda args: open_file(args.get("path", ""), args.get("program")),
    "windows_open_file": lambda args: open_file(args.get("path", ""), args.get("program")),
    "open_folder": lambda args: open_folder(args.get("path", "")),
    "windows_open_folder": lambda args: open_folder(args.get("path", "")),
    "create_folder": lambda args: create_folder(args.get("path", "")),
    "windows_create_folder": lambda args: create_folder(args.get("path", "")),
    "move_file": lambda args: move_file(args.get("source", ""), args.get("destination", "")),
    "windows_move_file": lambda args: move_file(args.get("source", ""), args.get("destination", "")),
    "copy_file": lambda args: copy_file(args.get("source", ""), args.get("destination", "")),
    "windows_copy_file": lambda args: copy_file(args.get("source", ""), args.get("destination", "")),
    "rename_file": lambda args: rename_file(args.get("source", ""), args.get("new_name", "")),
    "windows_rename_file": lambda args: rename_file(args.get("source", ""), args.get("new_name", "")),
    "delete_file": lambda args: delete_file(args.get("path", ""), args.get("confirm", False)),
    "windows_delete_file": lambda args: delete_file(args.get("path", ""), args.get("confirm", False)),
    "system_info": lambda args: system_info(),
    "windows_system_info": lambda args: system_info(),
    "volume_control": lambda args: volume_control(args.get("action", "get"), args.get("value")),
    "windows_volume_control": lambda args: volume_control(args.get("action", "get"), args.get("value")),
    "lock_windows": lambda args: lock_windows(),
    "windows_lock_windows": lambda args: lock_windows(),
    "shutdown_windows": lambda args: shutdown_windows(args.get("confirm", False), args.get("delay_seconds", 0)),
    "windows_shutdown_windows": lambda args: shutdown_windows(args.get("confirm", False), args.get("delay_seconds", 0)),
    "restart_windows": lambda args: restart_windows(args.get("confirm", False), args.get("delay_seconds", 0)),
    "windows_restart_windows": lambda args: restart_windows(args.get("confirm", False), args.get("delay_seconds", 0)),
    "run_command": lambda args: run_command(args.get("command", ""), args.get("confirm", False), args.get("timeout_seconds", 15)),
    "windows_run_command": lambda args: run_command(args.get("command", ""), args.get("confirm", False), args.get("timeout_seconds", 15)),
    # Direct Chrome CDP automation (Zero Extension Required)
    "chrome_status": lambda args: get_chrome_client().check_connection() if get_chrome_client else {"connected": False, "error": "chrome_cdp not loaded"},
    "chrome_launch": lambda args: get_chrome_client().launch_chrome(args.get("url", "https://www.google.com"), args.get("isolated", False)) if get_chrome_client else {"success": False, "error": "chrome_cdp not loaded"},
    "chrome_get_tabs": lambda args: get_chrome_client().get_myra_browser_state() if get_chrome_client else {"connected": False, "windows": [], "totalTabs": 0},
    "chrome_open_tab": lambda args: get_chrome_client().open_tab(args.get("url", "https://www.google.com")) if get_chrome_client else {"success": False, "error": "chrome_cdp not loaded"},
    "chrome_switch_tab": lambda args: get_chrome_client().activate_tab(args.get("tabId") or args.get("targetId") or args.get("tab_id") or 0) if get_chrome_client else {"success": False, "error": "chrome_cdp not loaded"},
    "chrome_close_tab": lambda args: get_chrome_client().close_tab(args.get("tabId") or args.get("targetId") or args.get("tab_id") or 0) if get_chrome_client else {"success": False, "error": "chrome_cdp not loaded"},
    "chrome_sync": lambda args: get_chrome_client().sync_to_myra(args.get("myra_url", "http://127.0.0.1:3000")) if get_chrome_client else {"success": False, "error": "chrome_cdp not loaded"},
}


def execute_tool(tool_name: str, args: Dict[str, Any]) -> Dict[str, Any]:
    """Dispatches tool execution with validation and structured error handling."""
    clean_name = tool_name.strip()
    handler = TOOL_REGISTRY.get(clean_name)
    if not handler:
        logger.warning(f"Requested unknown tool: '{tool_name}'")
        return {
            "success": False,
            "message": f"Tool '{tool_name}' is not recognized by the Windows Automation Service.",
            "available_tools": list(TOOL_REGISTRY.keys()),
        }

    logger.info(f"Executing tool: {clean_name} with args: {args}")
    try:
        result = handler(args or {})
        return result
    except Exception as err:
        logger.error(f"Error executing tool '{clean_name}': {err}", exc_info=True)
        return {
            "success": False,
            "message": f"Execution error in '{clean_name}': {str(err)}",
            "error": str(err),
        }


def create_fastapi_app():
    """Builds FastAPI application."""
    from fastapi import FastAPI, Request
    from fastapi.middleware.cors import CORSMiddleware
    from fastapi.responses import JSONResponse

    app = FastAPI(
        title="Ultron Windows Automation Service",
        description="Localhost API bridge providing native Windows OS control to AI Agent",
        version="1.0.0",
    )

    # Restrict CORS to localhost only for security
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["http://localhost:3000", "http://127.0.0.1:3000", "http://localhost:5173"],
        allow_credentials=True,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["*"],
    )

    @app.get("/health")
    async def health():
        return {
            "status": "ok",
            "service": "myra_windows_automation",
            "platform": sys.platform,
            "is_windows": sys.platform == "win32",
            "version": "1.0.0",
            "tools_count": len(TOOL_REGISTRY),
        }

    @app.get("/tools")
    async def list_tools():
        return {
            "success": True,
            "tools": list(TOOL_REGISTRY.keys()),
            "count": len(TOOL_REGISTRY),
        }

    @app.post("/execute")
    async def execute_endpoint(request: Request):
        try:
            body = await request.json()
            tool = body.get("tool") or body.get("name")
            args = body.get("args") or {}
            if not tool:
                return JSONResponse(status_code=400, content={"success": False, "message": "Field 'tool' is required."})
            result = execute_tool(tool, args)
            return JSONResponse(content=result)
        except Exception as e:
            return JSONResponse(status_code=500, content={"success": False, "message": str(e)})

    @app.get("/windows")
    async def windows_endpoint():
        return get_windows()

    @app.get("/processes")
    async def processes_endpoint():
        return get_processes()

    @app.get("/system")
    async def system_endpoint():
        return system_info()

    @app.get("/screenshot")
    async def screenshot_endpoint():
        return screenshot()

    return app


def run_fallback_http_server(host: str = "127.0.0.1", port: int = 5005):
    """Fallback standard library http.server if FastAPI/uvicorn is not yet installed."""
    from http.server import HTTPServer, BaseHTTPRequestHandler
    import urllib.parse

    class AutomationHandler(BaseHTTPRequestHandler):
        def _send_json(self, data: Any, status: int = 200):
            self.send_response(status)
            self.send_header("Content-Type", "application/json")
            self.send_header("Access-Control-Allow-Origin", "*")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type")
            self.end_headers()
            self.wfile.write(json.dumps(data).encode("utf-8"))

        def do_OPTIONS(self):
            self._send_json({"status": "ok"})

        def do_GET(self):
            parsed = urllib.parse.urlparse(self.path)
            if parsed.path in ["/health", "/"]:
                self._send_json({
                    "status": "ok",
                    "service": "myra_windows_automation",
                    "platform": sys.platform,
                    "is_windows": sys.platform == "win32",
                    "version": "1.0.0",
                    "tools_count": len(TOOL_REGISTRY),
                })
            elif parsed.path == "/tools":
                self._send_json({"success": True, "tools": list(TOOL_REGISTRY.keys())})
            elif parsed.path == "/windows":
                self._send_json(get_windows())
            elif parsed.path == "/processes":
                self._send_json(get_processes())
            elif parsed.path == "/system":
                self._send_json(system_info())
            elif parsed.path == "/screenshot":
                self._send_json(screenshot())
            elif parsed.path == "/chrome/status":
                self._send_json(get_chrome_client().check_connection() if get_chrome_client else {"connected": False})
            elif parsed.path == "/chrome/tabs":
                self._send_json(get_chrome_client().get_myra_browser_state() if get_chrome_client else {"connected": False, "windows": [], "totalTabs": 0})
            else:
                self._send_json({"error": "Not found"}, status=404)

        def do_POST(self):
            parsed = urllib.parse.urlparse(self.path)
            if parsed.path == "/execute":
                content_len = int(self.headers.get("Content-Length", 0))
                post_body = self.rfile.read(content_len)
                try:
                    data = json.loads(post_body.decode("utf-8"))
                    tool = data.get("tool") or data.get("name")
                    args = data.get("args") or {}
                    res = execute_tool(tool, args)
                    self._send_json(res)
                except Exception as err:
                    self._send_json({"success": False, "message": str(err)}, status=500)
            else:
                self._send_json({"error": "Not found"}, status=404)

    logger.info(f"Starting standard HTTP server fallback on http://{host}:{port}")
    httpd = HTTPServer((host, port), AutomationHandler)
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        logger.info("Server stopped by user.")


def _auto_chrome_background_worker(myra_url: str = "http://127.0.0.1:3000"):
    """
    Background worker that runs inside the Python server.
    Ensures Chrome is running with remote debugging port 9222 and
    periodically syncs open tabs to Ultron automatically.
    Zero extensions and zero separate launchers needed!
    """
    if not get_chrome_client:
        return

    time.sleep(1.5)  # Allow server to bind first
    client = get_chrome_client()
    logger.info("Auto-Chrome Engine started. Checking Chrome CDP status...")

    # 1. Check if Chrome CDP is already open; if not, launch it automatically!
    status = client.check_connection()
    if not status.get("connected"):
        logger.info("Chrome remote debugging not detected. Auto-launching Chrome with CDP...")
        try:
            launch_res = client.launch_chrome(initial_url="https://www.google.com")
            logger.info(f"Auto-launch Chrome result: {launch_res.get('message')}")
        except Exception as e:
            logger.warning(f"Could not auto-launch Chrome: {e}")

    # 2. Continuous lightweight background sync loop (every 2.5 seconds)
    while True:
        try:
            conn = client.check_connection()
            if conn.get("connected"):
                client.sync_to_myra(myra_url)
        except Exception:
            pass
        time.sleep(2.5)


def start_server(host: str = "127.0.0.1", port: int = 5005, auto_chrome: bool = True, myra_url: str = "http://127.0.0.1:3000"):
    """Starts the Python Windows Automation Service and automatically manages Chrome CDP."""
    logger.info(f"Initializing Ultron Windows Automation Backend on http://{host}:{port}...")

    if auto_chrome:
        worker_thread = threading.Thread(
            target=_auto_chrome_background_worker,
            args=(myra_url,),
            daemon=True,
            name="AutoChromeWorker",
        )
        worker_thread.start()
        logger.info("Background Auto-Chrome Worker daemon launched.")

    try:
        import uvicorn
        app = create_fastapi_app()
        uvicorn.run(app, host=host, port=port, log_level="info")
    except ImportError:
        logger.warning("FastAPI / Uvicorn not installed. Falling back to built-in HTTP server...")
        run_fallback_http_server(host=host, port=port)
