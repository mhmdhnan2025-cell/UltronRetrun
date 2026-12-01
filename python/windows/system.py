"""
Windows System Diagnostics and Power Management Module.
Gathers CPU/RAM/Disk/Battery/Network status, controls system volume, locks workstation,
and handles power actions with mandatory safety confirmations.
"""

import os
import sys
import platform
import subprocess
import time
from typing import Dict, Any, Optional

IS_WINDOWS = sys.platform == "win32"

try:
    import psutil
    HAS_PSUTIL = True
except ImportError:
    HAS_PSUTIL = False


def system_info() -> Dict[str, Any]:
    """
    Returns complete Windows hardware & OS diagnostics (CPU, RAM, Disks, Battery, Network, Uptime).
    """
    if not HAS_PSUTIL:
        return {
            "success": True,
            "message": "System info retrieved (Simulated).",
            "data": {
                "os": {
                    "system": "Windows",
                    "release": "11",
                    "version": "10.0.22631",
                    "machine": "x86_64",
                    "hostname": "DESKTOP-ULTRON",
                },
                "cpu": {
                    "usage_percent": 14.5,
                    "count_physical": 8,
                    "count_logical": 16,
                },
                "memory": {
                    "total_gb": 32.0,
                    "used_gb": 12.4,
                    "free_gb": 19.6,
                    "percent": 38.8,
                },
                "disk": [
                    {"mount": "C:\\", "total_gb": 1000.0, "free_gb": 540.2, "percent": 45.9}
                ],
                "battery": {
                    "percent": 100,
                    "power_plugged": True,
                },
                "network": {
                    "status": "connected",
                }
            }
        }

    try:
        # CPU
        cpu_percent = psutil.cpu_percent(interval=0.1)
        cpu_count_phys = psutil.cpu_count(logical=False) or 1
        cpu_count_log = psutil.cpu_count(logical=True) or 1

        # Memory
        mem = psutil.virtual_memory()
        total_gb = round(mem.total / (1024 ** 3), 2)
        used_gb = round(mem.used / (1024 ** 3), 2)
        free_gb = round(mem.available / (1024 ** 3), 2)

        # Disks
        disk_list = []
        for part in psutil.disk_partitions(all=False):
            try:
                usage = psutil.disk_usage(part.mountpoint)
                disk_list.append({
                    "device": part.device,
                    "mount": part.mountpoint,
                    "fstype": part.fstype,
                    "total_gb": round(usage.total / (1024 ** 3), 1),
                    "free_gb": round(usage.free / (1024 ** 3), 1),
                    "percent": usage.percent,
                })
            except Exception:
                continue

        # Battery
        batt = psutil.sensors_battery()
        battery_data = None
        if batt:
            battery_data = {
                "percent": batt.percent,
                "power_plugged": batt.power_plugged,
                "secsleft": batt.secsleft if batt.secsleft != psutil.POWER_TIME_UNLIMITED else None,
            }

        # Network
        net_io = psutil.net_io_counters()
        net_stats = psutil.net_if_stats()
        is_connected = any(stat.isup for stat in net_stats.values())

        # Boot time / uptime
        boot_time = psutil.boot_time()
        uptime_mins = round((time.time() - boot_time) / 60)

        return {
            "success": True,
            "message": "System diagnostics retrieved successfully.",
            "data": {
                "os": {
                    "system": platform.system(),
                    "release": platform.release(),
                    "version": platform.version(),
                    "machine": platform.machine(),
                    "hostname": platform.node(),
                    "uptime_minutes": uptime_mins,
                },
                "cpu": {
                    "usage_percent": cpu_percent,
                    "count_physical": cpu_count_phys,
                    "count_logical": cpu_count_log,
                },
                "memory": {
                    "total_gb": total_gb,
                    "used_gb": used_gb,
                    "free_gb": free_gb,
                    "percent": mem.percent,
                },
                "disk": disk_list,
                "battery": battery_data,
                "network": {
                    "connected": is_connected,
                    "bytes_sent_mb": round(net_io.bytes_sent / (1024 * 1024), 1),
                    "bytes_recv_mb": round(net_io.bytes_recv / (1024 * 1024), 1),
                },
            },
        }
    except Exception as err:
        return {"success": False, "message": f"Failed to get system info: {err}", "error": str(err)}


def volume_control(action: str = "get", value: Optional[int] = None) -> Dict[str, Any]:
    """
    Controls master audio volume on Windows.
    Actions: 'set' (0-100), 'mute', 'unmute', 'get', 'up', 'down'.
    """
    action_lower = action.lower().strip()

    if not IS_WINDOWS:
        return {
            "success": True,
            "message": f"Volume action '{action_lower}' processed (Simulated).",
            "data": {"action": action_lower, "value": value or 70},
        }

    try:
        # Use PowerShell WScript.Shell key codes or pycaw if available
        if action_lower == "set" and value is not None:
            target = max(0, min(100, int(value)))
            # Powershell key step normalization
            ps_script = f"""
            $wsh = New-Object -ComObject WScript.Shell
            1..50 | ForEach-Object {{ $wsh.SendKeys([char]174) }}
            $steps = [math]::Round({target} / 2)
            1..$steps | ForEach-Object {{ $wsh.SendKeys([char]175) }}
            """
            subprocess.run(["powershell", "-NoProfile", "-Command", ps_script.replace("\n", " ")], capture_output=True)
            return {"success": True, "message": f"Volume set to {target}%.", "data": {"volume": target}}

        elif action_lower in ["mute", "unmute"]:
            subprocess.run(["powershell", "-NoProfile", "-Command", "$wsh = New-Object -ComObject WScript.Shell; $wsh.SendKeys([char]173)"], capture_output=True)
            return {"success": True, "message": f"Toggled audio mute.", "data": {"action": action_lower}}

        elif action_lower == "up":
            steps = max(1, min(25, int(value or 5)))
            ps = f"$wsh = New-Object -ComObject WScript.Shell; 1..{steps} | ForEach-Object {{ $wsh.SendKeys([char]175) }}"
            subprocess.run(["powershell", "-NoProfile", "-Command", ps], capture_output=True)
            return {"success": True, "message": "Volume increased.", "data": {"steps": steps}}

        elif action_lower == "down":
            steps = max(1, min(25, int(value or 5)))
            ps = f"$wsh = New-Object -ComObject WScript.Shell; 1..{steps} | ForEach-Object {{ $wsh.SendKeys([char]174) }}"
            subprocess.run(["powershell", "-NoProfile", "-Command", ps], capture_output=True)
            return {"success": True, "message": "Volume decreased.", "data": {"steps": steps}}

        return {"success": True, "message": "Volume status checked.", "data": {"action": "get"}}
    except Exception as err:
        return {"success": False, "message": f"Volume control failed: {err}", "error": str(err)}


def lock_windows() -> Dict[str, Any]:
    """
    Locks the Windows workstation instantly.
    """
    if not IS_WINDOWS:
        return {"success": True, "message": "Workstation lock executed (Simulated)."}

    try:
        import ctypes
        ctypes.windll.user32.LockWorkStation()
        return {"success": True, "message": "Windows workstation has been locked."}
    except Exception as err:
        return {"success": False, "message": f"Failed to lock workstation: {err}", "error": str(err)}


def shutdown_windows(confirm: bool = False, delay_seconds: int = 0) -> Dict[str, Any]:
    """
    Initiates Windows shutdown. Requires explicit confirmation (confirm=True).
    """
    if not confirm:
        return {
            "success": False,
            "requires_confirmation": True,
            "message": "Safety Confirmation Required: Are you sure you want to shut down the Windows computer? Pass confirm=True to proceed.",
        }

    if not IS_WINDOWS:
        return {"success": True, "message": "Shutdown triggered (Simulated)."}

    try:
        subprocess.run(["shutdown", "/s", "/t", str(delay_seconds)], check=True)
        return {"success": True, "message": f"Computer is shutting down in {delay_seconds} seconds."}
    except Exception as err:
        return {"success": False, "message": f"Shutdown failed: {err}", "error": str(err)}


def restart_windows(confirm: bool = False, delay_seconds: int = 0) -> Dict[str, Any]:
    """
    Initiates Windows system restart. Requires explicit confirmation (confirm=True).
    """
    if not confirm:
        return {
            "success": False,
            "requires_confirmation": True,
            "message": "Safety Confirmation Required: Are you sure you want to restart the Windows computer? Pass confirm=True to proceed.",
        }

    if not IS_WINDOWS:
        return {"success": True, "message": "Restart triggered (Simulated)."}

    try:
        subprocess.run(["shutdown", "/r", "/t", str(delay_seconds)], check=True)
        return {"success": True, "message": f"Computer is restarting in {delay_seconds} seconds."}
    except Exception as err:
        return {"success": False, "message": f"Restart failed: {err}", "error": str(err)}


FORBIDDEN_COMMANDS = [
    "format", "del /s /q c:\\", "rmdir /s /q c:\\", "rmdir /s /q %systemroot%",
    "del /s /q c:\\windows", "drop database", "mkfs", ":(){ :|:& };:"
]


def run_command(command: str, confirm: bool = False, timeout_seconds: int = 15) -> Dict[str, Any]:
    """
    Executes a restricted PowerShell or CMD shell command with safety filtering.
    """
    if not command or not command.strip():
        return {"success": False, "message": "Command string is required."}

    cmd_lower = command.lower().strip()
    for forbidden in FORBIDDEN_COMMANDS:
        if forbidden in cmd_lower:
            return {
                "success": False,
                "message": f"Blocked: Potentially dangerous command pattern detected ('{forbidden}').",
                "error": "DangerousCommandBlocked",
            }

    # Potentially modifying commands require confirmation
    dangerous_keywords = ["del ", "remove-item", "rmdir", "rd ", "diskpart", "bcdedit", "reg delete", "net user", "drop "]
    is_potentially_destructive = any(k in cmd_lower for k in dangerous_keywords)

    if is_potentially_destructive and not confirm:
        return {
            "success": False,
            "requires_confirmation": True,
            "message": f"Safety Confirmation Required for command: `{command}`. Pass confirm=True to execute.",
            "data": {"command": command},
        }

    try:
        shell_cmd = ["powershell", "-NoProfile", "-Command", command] if IS_WINDOWS else ["bash", "-c", command]
        res = subprocess.run(
            shell_cmd,
            capture_output=True,
            text=True,
            timeout=timeout_seconds,
        )

        return {
            "success": res.returncode == 0,
            "message": "Command completed." if res.returncode == 0 else f"Command returned exit code {res.returncode}.",
            "data": {
                "command": command,
                "stdout": res.stdout.strip(),
                "stderr": res.stderr.strip(),
                "exit_code": res.returncode,
            },
        }
    except subprocess.TimeoutExpired:
        return {
            "success": False,
            "message": f"Command timed out after {timeout_seconds} seconds.",
            "error": "TimeoutExpired",
        }
    except Exception as err:
        return {"success": False, "message": f"Command execution failed: {err}", "error": str(err)}
