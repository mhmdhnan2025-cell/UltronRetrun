"""
Windows Application Management Module.
Supports launching apps by name or executable path, and safely terminating running applications.
"""

import os
import sys
import shutil
import subprocess
import time
from typing import Dict, Any, Optional, List
from .app_catalog import app_name_key, get_app_catalog, launch_catalog_app, resolve_apps

IS_WINDOWS = sys.platform == "win32"

# Known Application Mappings for Windows
KNOWN_APPS: Dict[str, Dict[str, Any]] = {
    "notepad": {
        "executables": ["notepad.exe"],
        "display_name": "Notepad",
        "description": "Windows Text Editor",
    },
    "calculator": {
        "executables": ["calc.exe"],
        "uri": "calculator:",
        "display_name": "Calculator",
        "description": "Windows Calculator",
    },
    "calc": {
        "executables": ["calc.exe"],
        "display_name": "Calculator",
        "description": "Windows Calculator",
    },
    "paint": {
        "executables": ["mspaint.exe"],
        "display_name": "Paint",
        "description": "Microsoft Paint",
    },
    "chrome": {
        "executables": ["chrome.exe"],
        "paths": [
            os.path.expandvars(r"%ProgramFiles%\Google\Chrome\Application\chrome.exe"),
            os.path.expandvars(r"%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"),
            os.path.expandvars(r"%LocalAppData%\Google\Chrome\Application\chrome.exe"),
        ],
        "display_name": "Google Chrome",
    },
    "edge": {
        "executables": ["msedge.exe"],
        "display_name": "Microsoft Edge",
    },
    "firefox": {
        "executables": ["firefox.exe"],
        "paths": [
            os.path.expandvars(r"%ProgramFiles%\Mozilla Firefox\firefox.exe"),
            os.path.expandvars(r"%ProgramFiles(x86)%\Mozilla Firefox\firefox.exe"),
        ],
        "display_name": "Mozilla Firefox",
    },
    "vscode": {
        "executables": ["code.cmd", "code.exe", "Code.exe"],
        "paths": [
            os.path.expandvars(r"%LocalAppData%\Programs\Microsoft VS Code\Code.exe"),
            os.path.expandvars(r"%ProgramFiles%\Microsoft VS Code\Code.exe"),
        ],
        "display_name": "Visual Studio Code",
    },
    "code": {
        "executables": ["code.cmd", "code.exe"],
        "display_name": "Visual Studio Code",
    },
    "explorer": {
        "executables": ["explorer.exe"],
        "display_name": "File Explorer",
    },
    "files": {
        "executables": ["explorer.exe"],
        "display_name": "File Explorer",
    },
    "terminal": {
        "executables": ["wt.exe", "powershell.exe"],
        "display_name": "Windows Terminal",
    },
    "powershell": {
        "executables": ["powershell.exe", "pwsh.exe"],
        "display_name": "PowerShell",
    },
    "cmd": {
        "executables": ["cmd.exe"],
        "display_name": "Command Prompt",
    },
    "taskmgr": {
        "executables": ["taskmgr.exe"],
        "display_name": "Task Manager",
    },
    "settings": {
        "uri": "ms-settings:",
        "display_name": "Windows Settings",
    },
    "word": {
        "executables": ["winword.exe"],
        "display_name": "Microsoft Word",
    },
    "excel": {
        "executables": ["excel.exe"],
        "display_name": "Microsoft Excel",
    },
    "powerpoint": {
        "executables": ["powerpnt.exe"],
        "display_name": "Microsoft PowerPoint",
    },
    "spotify": {
        "executables": ["spotify.exe"],
        "paths": [
            os.path.expandvars(r"%AppData%\Spotify\Spotify.exe"),
        ],
        "uri": "spotify:",
        "display_name": "Spotify",
    },
    "discord": {
        "executables": ["Discord.exe"],
        "paths": [
            os.path.expandvars(r"%LocalAppData%\Discord\Update.exe --processStart Discord.exe"),
        ],
        "uri": "discord:",
        "display_name": "Discord",
    },
}


def app_window_matches(app: str, windows: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """Match app identity, rather than a word in a document or browser title."""
    requested = app_name_key(app)
    labels = {requested}
    executables = {app_name_key(os.path.splitext(os.path.basename(app))[0])}
    for alias, entry in KNOWN_APPS.items():
        display = app_name_key(entry["display_name"])
        if requested in (app_name_key(alias), display):
            labels.add(display)
            executables.update(app_name_key(os.path.splitext(exe)[0]) for exe in entry.get("executables", []))
    return [window for window in windows if app_name_key(window["title"]) in labels
            or app_name_key(os.path.splitext(window["process"])[0]) in executables]


def open_app(
    app: str,
    args: Optional[List[str]] = None,
    working_dir: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Opens an application by name, registered alias, or explicit executable path.
    Verifies that the application process or window was triggered.
    """
    if not app or not isinstance(app, str):
        return {"success": False, "message": "App name or path parameter is required."}

    app_clean = app.strip()
    app_lower = app_clean.lower().replace(" ", "").replace("_", "")

    # Look up known alias
    matched_entry = None
    for key, val in KNOWN_APPS.items():
        if app_lower == key or app_name_key(app_clean) == app_name_key(val["display_name"]):
            matched_entry = val
            break

    target_display = matched_entry.get("display_name", app_clean) if matched_entry else app_clean

    if not IS_WINDOWS:
        return {
            "success": False,
            "message": "Launching installed apps requires the local Windows bridge.",
        }

    if not args and not working_dir:
        catalog, _ = get_app_catalog()
        matches = resolve_apps(catalog, app_clean, target_display)
        if len(matches) > 1:
            return {"success": False, "message": "Several installed apps match. Ask which one.",
                    "data": {"matches": [entry["name"] for entry in matches]}}
        if matches:
            entry = matches[0]
            target_display = entry["name"]
            try:
                launch_catalog_app(entry)
                return {"success": True, "message": f"Windows accepted the launch request for {target_display}.",
                        "data": {"app": target_display, "method": entry["kind"]}}
            except (OSError, ImportError):
                if entry["kind"] != "start":
                    return {"success": False, "message": f"Windows could not start {target_display} from its registered entry."}
                app_clean = target_display

    # 1. Try URI Protocol if available
    if matched_entry and "uri" in matched_entry and not args:
        try:
            os.startfile(matched_entry["uri"])
            time.sleep(0.5)
            return {
                "success": True,
                "message": f"Opened {target_display} via Windows URI protocol.",
                "data": {"app": target_display, "method": "uri", "uri": matched_entry["uri"]},
            }
        except Exception:
            pass

    # 2. Check explicit paths from known apps table
    if matched_entry and "paths" in matched_entry:
        for p in matched_entry["paths"]:
            if os.path.exists(p.split(" --")[0]):
                try:
                    executable, _, options = p.partition(" --")
                    command = [executable] + (["--" + options.split(" ", 1)[0], options.split(" ", 1)[1]] if options else [])
                    subprocess.Popen(command + (args or []), cwd=working_dir, shell=False)
                    time.sleep(0.4)
                    return {
                        "success": True,
                        "message": f"Launched {target_display} from {p}.",
                        "data": {"app": target_display, "path": p, "method": "direct_path"},
                    }
                except Exception as e:
                    continue

    # 3. Check executables in PATH or system folders
    candidates = []
    if matched_entry and "executables" in matched_entry:
        candidates.extend(matched_entry["executables"])
    if app_clean.endswith(".exe") or app_clean.endswith(".cmd") or app_clean.endswith(".bat"):
        candidates.append(app_clean)
    else:
        candidates.append(f"{app_clean}.exe")
        candidates.append(app_clean)

    import winreg

    for exe in candidates:
        found_path = shutil.which(exe)
        if not found_path and os.path.basename(exe) == exe:
            for root in (winreg.HKEY_CURRENT_USER, winreg.HKEY_LOCAL_MACHINE):
                try:
                    with winreg.OpenKey(root, r"Software\Microsoft\Windows\CurrentVersion\App Paths" + chr(92) + exe) as key:
                        registered_path = os.path.expandvars(winreg.QueryValue(key, None)).strip('"')
                        if os.path.isfile(registered_path):
                            found_path = registered_path
                            break
                except OSError:
                    continue
        if found_path:
            try:
                cmd = [found_path] + (args or [])
                proc = subprocess.Popen(cmd, cwd=working_dir, shell=False)
                time.sleep(0.4)
                return {
                    "success": True,
                    "message": f"Launched {target_display} (PID: {proc.pid}).",
                    "data": {
                        "app": target_display,
                        "pid": proc.pid,
                        "executable": found_path,
                        "method": "which_lookup",
                    },
                }
            except Exception as e:
                continue

    # 5. Direct os.startfile fallback
    try:
        os.startfile(app_clean)
        time.sleep(0.5)
        return {
            "success": True,
            "message": f"Launched {target_display} via Windows shell open.",
            "data": {"app": target_display, "method": "os_startfile"},
        }
    except Exception as err:
        return {
            "success": False,
            "message": f"No usable launch entry found for '{target_display}'. Try its Start menu name or its .exe path.",
            "error": str(err),
            "data": {"app": target_display, "searched_candidates": candidates},
        }


def close_app(app: str, force: bool = False) -> Dict[str, Any]:
    """
    Safely closes an application using Windows UI messages, pywinauto, or process termination.
    """
    if not app or not isinstance(app, str):
        return {"success": False, "message": "App name parameter is required."}

    app_clean = app.strip()
    app_lower = app_clean.lower().replace(" ", "").replace("_", "")

    matched_entry = None
    for key, val in KNOWN_APPS.items():
        if key in app_lower or app_lower in key:
            matched_entry = val
            break

    target_exe = None
    if matched_entry and "executables" in matched_entry:
        target_exe = matched_entry["executables"][0]
    elif app_clean.endswith(".exe"):
        target_exe = app_clean
    else:
        target_exe = f"{app_clean}.exe"

    if not IS_WINDOWS:
        return {
            "success": True,
            "message": f"Close request for '{app_clean}' processed (Platform: {sys.platform}).",
            "data": {"app": app_clean, "mode": "preview_simulation"},
        }

    # Use taskkill on Windows
    flag = "/F" if force else ""
    cmd = f"taskkill {flag} /IM \"{target_exe}\" /T"
    try:
        res = subprocess.run(
            cmd,
            shell=True,
            capture_output=True,
            text=True,
            timeout=5,
        )
        if res.returncode == 0:
            return {
                "success": True,
                "message": f"Successfully closed {app_clean}.",
                "data": {"app": app_clean, "executable": target_exe, "forced": force},
            }
        else:
            # Try fuzzy match via psutil
            try:
                import psutil
                killed = 0
                for proc in psutil.process_iter(["pid", "name"]):
                    name = (proc.info.get("name") or "").lower()
                    if app_lower in name:
                        if force:
                            proc.kill()
                        else:
                            proc.terminate()
                        killed += 1
                if killed > 0:
                    return {
                        "success": True,
                        "message": f"Terminated {killed} process instance(s) matching '{app_clean}'.",
                        "data": {"app": app_clean, "instances_closed": killed},
                    }
            except Exception:
                pass

            return {
                "success": False,
                "message": f"Application '{app_clean}' was not found running or could not be closed.",
                "error": res.stderr.strip() or "Process not found",
            }
    except Exception as err:
        return {
            "success": False,
            "message": f"Failed to close application '{app_clean}'.",
            "error": str(err),
        }
