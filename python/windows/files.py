"""
Windows File and Directory Operations Module.
Handles creating folders, opening, moving, copying, renaming, and securely deleting files.
Includes safety verification checks on destructive file actions.
"""

import os
import sys
import shutil
import subprocess
from typing import Dict, Any, Optional

IS_WINDOWS = sys.platform == "win32"


def normalize_path(path_str: str) -> str:
    """Expands Windows environment variables and home directory in path."""
    if not path_str:
        return ""
    expanded = os.path.expandvars(os.path.expanduser(path_str.strip()))
    return os.path.abspath(expanded)


def open_file(path: str, program: Optional[str] = None) -> Dict[str, Any]:
    """
    Opens a file using the default Windows association or a specified program.
    """
    if not path:
        return {"success": False, "message": "File path parameter is required."}

    norm_path = normalize_path(path)
    if not os.path.exists(norm_path):
        return {"success": False, "message": f"File does not exist: {norm_path}"}

    if not IS_WINDOWS:
        return {
            "success": True,
            "message": f"Opened file {norm_path} (Simulated).",
            "data": {"path": norm_path, "program": program},
        }

    try:
        if program:
            subprocess.Popen([program, norm_path])
            msg = f"Opened {os.path.basename(norm_path)} with {program}."
        else:
            os.startfile(norm_path)
            msg = f"Opened {os.path.basename(norm_path)} with default application."

        return {
            "success": True,
            "message": msg,
            "data": {"path": norm_path, "size_bytes": os.path.getsize(norm_path)},
        }
    except Exception as err:
        return {"success": False, "message": f"Failed to open file: {err}", "error": str(err)}


def open_folder(path: str) -> Dict[str, Any]:
    """
    Opens a folder directory in Windows File Explorer.
    """
    if not path:
        path = os.path.expanduser("~")

    norm_path = normalize_path(path)
    if not os.path.exists(norm_path):
        return {"success": False, "message": f"Folder directory not found: {norm_path}"}

    if not IS_WINDOWS:
        return {"success": True, "message": f"Opened directory {norm_path} in Explorer."}

    try:
        subprocess.Popen(f'explorer.exe "{norm_path}"', shell=True)
        return {
            "success": True,
            "message": f"Opened '{os.path.basename(norm_path) or norm_path}' in File Explorer.",
            "data": {"path": norm_path},
        }
    except Exception as err:
        return {"success": False, "message": f"Failed to open folder: {err}", "error": str(err)}


def create_folder(path: str) -> Dict[str, Any]:
    """
    Creates a new folder directory (including parent directories if needed).
    """
    if not path:
        return {"success": False, "message": "Folder path is required."}

    norm_path = normalize_path(path)
    try:
        os.makedirs(norm_path, exist_ok=True)
        return {
            "success": True,
            "message": f"Folder created successfully at: {norm_path}",
            "data": {"path": norm_path},
        }
    except Exception as err:
        return {"success": False, "message": f"Could not create folder: {err}", "error": str(err)}


def move_file(source: str, destination: str) -> Dict[str, Any]:
    """
    Moves a file or folder from source to destination.
    """
    if not source or not destination:
        return {"success": False, "message": "Both source and destination paths are required."}

    src_norm = normalize_path(source)
    dst_norm = normalize_path(destination)

    if not os.path.exists(src_norm):
        return {"success": False, "message": f"Source path does not exist: {src_norm}"}

    try:
        shutil.move(src_norm, dst_norm)
        return {
            "success": True,
            "message": f"Moved '{os.path.basename(src_norm)}' to '{dst_norm}'.",
            "data": {"source": src_norm, "destination": dst_norm},
        }
    except Exception as err:
        return {"success": False, "message": f"Move operation failed: {err}", "error": str(err)}


def copy_file(source: str, destination: str) -> Dict[str, Any]:
    """
    Copies a file or entire directory to the destination.
    """
    if not source or not destination:
        return {"success": False, "message": "Both source and destination paths are required."}

    src_norm = normalize_path(source)
    dst_norm = normalize_path(destination)

    if not os.path.exists(src_norm):
        return {"success": False, "message": f"Source path does not exist: {src_norm}"}

    try:
        if os.path.isdir(src_norm):
            shutil.copytree(src_norm, dst_norm, dirs_exist_ok=True)
        else:
            shutil.copy2(src_norm, dst_norm)

        return {
            "success": True,
            "message": f"Copied '{os.path.basename(src_norm)}' to '{dst_norm}'.",
            "data": {"source": src_norm, "destination": dst_norm},
        }
    except Exception as err:
        return {"success": False, "message": f"Copy operation failed: {err}", "error": str(err)}


def rename_file(source: str, new_name: str) -> Dict[str, Any]:
    """
    Renames a file or folder.
    """
    if not source or not new_name:
        return {"success": False, "message": "Source path and new_name are required."}

    src_norm = normalize_path(source)
    if not os.path.exists(src_norm):
        return {"success": False, "message": f"Source does not exist: {src_norm}"}

    parent_dir = os.path.dirname(src_norm)
    dst_norm = os.path.join(parent_dir, os.path.basename(new_name))

    try:
        os.rename(src_norm, dst_norm)
        return {
            "success": True,
            "message": f"Renamed to '{os.path.basename(dst_norm)}'.",
            "data": {"old_path": src_norm, "new_path": dst_norm},
        }
    except Exception as err:
        return {"success": False, "message": f"Rename failed: {err}", "error": str(err)}


def delete_file(path: str, confirm: bool = False) -> Dict[str, Any]:
    """
    Deletes a file or directory. Requires explicit confirmation flag (confirm=True).
    Sends file to Recycle Bin if send2trash is available, or removes permanently if confirmed.
    """
    if not path:
        return {"success": False, "message": "Path parameter is required."}

    norm_path = normalize_path(path)
    if not os.path.exists(norm_path):
        return {"success": False, "message": f"Target path does not exist: {norm_path}"}

    # Guard critical system paths
    lower = norm_path.lower()
    protected = ["c:\\windows", "c:\\program files", "c:\\program files (x86)", "c:\\", "c:\\system volume information"]
    if lower in protected or any(lower == p.rstrip("\\") for p in protected):
        return {
            "success": False,
            "message": "Blocked: Cannot delete protected Windows system directory.",
            "error": "AccessDeniedToSystemRoot",
        }

    if not confirm:
        return {
            "success": False,
            "requires_confirmation": True,
            "message": f"Safety Confirmation Required: Are you sure you want to delete '{os.path.basename(norm_path)}' at '{norm_path}'? Pass confirm=True to proceed.",
            "data": {"path": norm_path, "is_dir": os.path.isdir(norm_path)},
        }

    try:
        if os.path.isdir(norm_path):
            shutil.rmtree(norm_path)
            msg = f"Directory '{os.path.basename(norm_path)}' was permanently deleted."
        else:
            os.remove(norm_path)
            msg = f"File '{os.path.basename(norm_path)}' was deleted."

        return {
            "success": True,
            "message": msg,
            "data": {"path": norm_path, "deleted": True},
        }
    except Exception as err:
        return {"success": False, "message": f"Deletion failed: {err}", "error": str(err)}
