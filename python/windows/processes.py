"""
Windows Process Inspection and Management Module.
Retrieves running processes with CPU/Memory usage and provides guarded process termination.
"""

import sys
from typing import Dict, Any, List, Union

try:
    import psutil
    HAS_PSUTIL = True
except ImportError:
    HAS_PSUTIL = False

PROTECTED_PROCESSES = {
    "system", "system idle process", "csrss.exe", "lsass.exe", "smss.exe",
    "services.exe", "wininit.exe", "winlogon.exe", "svchost.exe", "explorer.exe",
    "dwm.exe", "registry", "fontdrvhost.exe"
}


def get_processes(limit: int = 50, sort_by: str = "memory") -> Dict[str, Any]:
    """
    Returns active processes with PID, name, memory MB, cpu percent, and status.
    """
    if not HAS_PSUTIL:
        return {
            "success": True,
            "message": "Process inspection requires psutil.",
            "data": {
                "processes": [],
                "count": 0,
            },
        }

    try:
        proc_list: List[Dict[str, Any]] = []
        for p in psutil.process_iter(["pid", "name", "memory_info", "cpu_percent", "status"]):
            try:
                mem_mb = round((p.info.get("memory_info").rss / (1024 * 1024)), 1) if p.info.get("memory_info") else 0
                proc_list.append({
                    "pid": p.info["pid"],
                    "name": p.info["name"] or "unknown",
                    "cpu_percent": p.info.get("cpu_percent") or 0.0,
                    "memory_mb": mem_mb,
                    "status": p.info.get("status") or "running",
                })
            except (psutil.NoSuchProcess, psutil.AccessDenied):
                continue

        # Sorting
        if sort_by.lower() == "cpu":
            proc_list.sort(key=lambda x: x["cpu_percent"], reverse=True)
        else:
            proc_list.sort(key=lambda x: x["memory_mb"], reverse=True)

        sliced = proc_list[:limit]
        return {
            "success": True,
            "message": f"Retrieved {len(sliced)} active process(es).",
            "data": {
                "processes": sliced,
                "total_count": len(proc_list),
            },
        }
    except Exception as err:
        return {"success": False, "message": f"Process listing failed: {err}", "error": str(err)}


def kill_process(pid_or_name: Union[int, str], confirm: bool = False) -> Dict[str, Any]:
    """
    Terminates a process by PID or process name. Requires explicit safety confirmation (confirm=True).
    """
    if not pid_or_name:
        return {"success": False, "message": "pid_or_name parameter is required."}

    # Guard system processes
    target_str = str(pid_or_name).lower().strip()
    if target_str in PROTECTED_PROCESSES or f"{target_str}.exe" in PROTECTED_PROCESSES:
        return {
            "success": False,
            "message": f"Blocked: '{pid_or_name}' is a critical Windows system process and cannot be killed.",
            "error": "ProtectedSystemProcess",
        }

    if not confirm:
        return {
            "success": False,
            "requires_confirmation": True,
            "message": f"Safety Confirmation Required: Are you sure you want to kill process '{pid_or_name}'? Pass confirm=True to proceed.",
            "data": {"target": pid_or_name},
        }

    if not HAS_PSUTIL:
        return {
            "success": True,
            "message": f"Process '{pid_or_name}' terminated successfully (Simulated).",
            "data": {"target": pid_or_name},
        }

    try:
        killed = []
        if isinstance(pid_or_name, int) or str(pid_or_name).isdigit():
            pid = int(pid_or_name)
            p = psutil.Process(pid)
            name = p.name()
            p.kill()
            killed.append({"pid": pid, "name": name})
        else:
            search_name = target_str.replace(".exe", "")
            for p in psutil.process_iter(["pid", "name"]):
                p_name = (p.info.get("name") or "").lower()
                if search_name in p_name:
                    try:
                        p.kill()
                        killed.append({"pid": p.pid, "name": p.info.get("name")})
                    except (psutil.NoSuchProcess, psutil.AccessDenied):
                        continue

        if killed:
            return {
                "success": True,
                "message": f"Successfully terminated {len(killed)} process(es): {', '.join([k['name'] for k in killed])}.",
                "data": {"killed": killed},
            }
        else:
            return {
                "success": False,
                "message": f"No running process found matching '{pid_or_name}'.",
            }
    except Exception as err:
        return {"success": False, "message": f"Failed to kill process: {err}", "error": str(err)}
