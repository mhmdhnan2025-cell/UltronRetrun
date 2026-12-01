"""Discover launchable apps registered for the current Windows user."""

import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import time
from functools import lru_cache


def app_name_key(name):
    return "".join(char for char in name.casefold() if char.isalnum())


@lru_cache(maxsize=1)
def _scan_catalog(_time_bucket):
    apps = []
    warnings = []
    if sys.platform != "win32":
        return apps, ["Windows app discovery is unavailable on this platform."]

    try:
        powershell = shutil.which("powershell.exe") or "powershell.exe"
        result = subprocess.run(
            [powershell, "-NoProfile", "-NonInteractive", "-Command",
             "[Console]::OutputEncoding=[Text.Encoding]::UTF8; @(Get-StartApps -ErrorAction Stop | Select-Object Name,AppID) | ConvertTo-Json -Compress"],
            capture_output=True, encoding="utf-8-sig", errors="replace",
            timeout=12, check=True, creationflags=subprocess.CREATE_NO_WINDOW,
        )
        entries = json.loads(result.stdout or "[]")
        if isinstance(entries, dict):
            entries = [entries]
        for entry in entries:
            if entry.get("Name") and entry.get("AppID"):
                apps.append({"name": entry["Name"], "kind": "start", "target": entry["AppID"]})
    except (OSError, ValueError, subprocess.SubprocessError):
        warnings.append("Windows Start and Store app entries could not be refreshed.")

    known_names = {app_name_key(app["name"]) for app in apps}

    def add_fallback(name, kind, target):
        key = app_name_key(name)
        if key and key not in known_names:
            known_names.add(key)
            apps.append({"name": name, "kind": kind, "target": str(target)})

    for variable, relative in (
        ("APPDATA", "Microsoft/Windows/Start Menu/Programs"),
        ("ProgramData", "Microsoft/Windows/Start Menu/Programs"),
        ("USERPROFILE", "Desktop"),
        ("PUBLIC", "Desktop"),
        ("OneDrive", "Desktop"),
    ):
        base = os.environ.get(variable)
        if base:
            for shortcut in sorted((Path(base) / relative).rglob("*.lnk")):
                add_fallback(shortcut.stem, "shortcut", shortcut)

    import winreg

    for root in (winreg.HKEY_CURRENT_USER, winreg.HKEY_LOCAL_MACHINE):
        for view in (winreg.KEY_WOW64_64KEY, winreg.KEY_WOW64_32KEY):
            try:
                with winreg.OpenKey(root, r"Software\Microsoft\Windows\CurrentVersion\App Paths", 0, winreg.KEY_READ | view) as folder:
                    for index in range(winreg.QueryInfoKey(folder)[0]):
                        executable = winreg.EnumKey(folder, index)
                        try:
                            with winreg.OpenKey(folder, executable) as entry:
                                target = os.path.expandvars(winreg.QueryValue(entry, None)).strip('"')
                                if os.path.isfile(target):
                                    add_fallback(Path(executable).stem, "registered", target)
                        except OSError:
                            continue
            except OSError:
                continue
    return sorted(apps, key=lambda app: app["name"].casefold()), warnings


def resolve_apps(apps, query, alias=""):
    key = app_name_key(query)
    if not key:
        return []
    exact = [app for app in apps if app_name_key(app["name"]) == key]
    if exact:
        return exact
    alias_key = app_name_key(alias)
    expanded = [app for app in apps if app_name_key(app["name"]) == alias_key]
    if expanded:
        return expanded
    return [app for app in apps if key in app_name_key(app["name"])]


def get_app_catalog(refresh=False):
    if refresh:
        _scan_catalog.cache_clear()
    return _scan_catalog(int(time.monotonic() // 60))


def list_installed_apps(query="", refresh=False):
    apps, warnings = get_app_catalog(refresh)
    filtered = resolve_apps(apps, query) if query.strip() else apps
    return {
        "success": bool(apps) or not warnings,
        "message": f"Found {len(filtered)} launchable app entries.",
        "data": {"apps": [{"name": app["name"], "source": app["kind"]} for app in filtered],
                 "count": len(filtered), "warnings": warnings},
    }


def launch_catalog_app(app):
    if app["kind"] == "start":
        import pythoncom
        from win32com.client import Dispatch

        pythoncom.CoInitialize()
        try:
            folder = Dispatch("Shell.Application").NameSpace("shell:AppsFolder")
            item = folder.ParseName(app["target"]) if folder is not None else None
            if item is not None:
                item.InvokeVerb()
                return
        except pythoncom.com_error:
            pass
        finally:
            pythoncom.CoUninitialize()
        os.startfile("shell:AppsFolder\\" + app["target"])
    else:
        os.startfile(app["target"])
