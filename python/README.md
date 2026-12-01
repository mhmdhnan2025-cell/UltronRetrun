# Ultron Windows Automation Backend (Python Service)

This directory contains the dedicated Python-based Windows Automation backend for the **Ultron AI Desktop Assistant**. It extends Ultron's capabilities to control native Windows desktop applications, UI elements, mouse/keyboard interactions, process inspection, file management, and system power controls without breaking or modifying existing browser automation.

---

## 🏗️ Architecture

```text
React / TypeScript UI
        ↓
Ultron Agent (Gemini 3.7 / Gemini Live)
        ↓
Tool Dispatcher
 ├── Browser Tools  →  TypeScript + Playwright / Web Actions (Chrome, YouTube, Search)
 └── Windows Tools  →  Python Automation Service (Localhost REST API)
                             ↓
                        Windows OS APIs (pywinauto, pywin32, psutil, pyautogui)
```

---

## 🚀 Quick Setup & Installation

### 1. Requirements
- Python 3.10+
- Windows 10 / 11 (or macOS/Linux for development simulation mode)

### 2. Install Dependencies
```bash
pip install -r python/requirements.txt
```

*(On Windows, this will install `pywin32`, `pywinauto`, `psutil`, `pyautogui`, `Pillow`, and `fastapi`/`uvicorn`)*.

### 3. Run the Windows Service
```bash
python python/main.py --port 5005
```

The service will start on `http://127.0.0.1:5005`.

---

## 📡 REST API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/health` | Service health status, platform info, and registered tool counts |
| `GET` | `/tools` | List of all supported Windows automation tools |
| `POST` | `/execute` | Execute a structured Windows tool with JSON payload |
| `GET` | `/windows` | Enumerate all visible windows (title, hwnd, bounds, pid) |
| `GET` | `/processes` | List active processes sorted by memory or CPU |
| `GET` | `/system` | Full system telemetry (CPU, RAM, Disks, Battery, Network) |
| `GET` | `/screenshot`| Capture screen or window encoded in Base64 PNG |

### Example Request (`POST /execute`)
```json
{
  "tool": "windows_open_app",
  "args": {
    "app": "notepad"
  }
}
```

### Example Response
```json
{
  "success": true,
  "message": "Launched Notepad (PID: 12480).",
  "data": {
    "app": "Notepad",
    "pid": 12480,
    "method": "which_lookup"
  }
}
```

---

## 🛠️ Implemented Windows Tools

1. **`windows_open_app`**: Launch apps by name (Notepad, Calculator, VS Code, Paint, Chrome, etc.) or executable path.
2. **`windows_close_app`**: Safely close running applications.
3. **`windows_focus_window`**: Bring a window to foreground using title or HWND.
4. **`windows_minimize_window`**, **`windows_maximize_window`**, **`windows_restore_window`**: Window state management.
5. **`windows_find_ui_element`**: Semantic accessibility UI tree search using `pywinauto` (UIA backend).
6. **`windows_click_ui_element`**: Click buttons, menu items, tabs by name/accessibility ID.
7. **`windows_type_into_ui_element`**: Focus and type into specific text boxes.
8. **`windows_click`**, **`windows_double_click`**, **`windows_drag`**, **`windows_scroll`**: Mouse automation with coordinate fallback.
9. **`windows_type_text`**, **`windows_press_key`**: Keyboard typing and multi-key hotkeys (`ctrl+c`, `alt+tab`, etc.).
10. **`windows_screenshot`**: Desktop / window capture in Base64.
11. **`windows_get_windows`**: Enumerate open windows with process info and dimensions.
12. **`windows_get_processes`**, **`windows_kill_process`**: Process inspection and guarded termination (`confirm: true` required).
13. **`windows_open_file`**, **`windows_open_folder`**, **`windows_create_folder`**, **`windows_move_file`**, **`windows_copy_file`**, **`windows_rename_file`**, **`windows_delete_file`**: Complete file operations with safety checks.
14. **`windows_system_info`**: CPU, RAM, Disk partitions, Battery, and Network status.
15. **`windows_volume_control`**: Master volume get/set/mute/unmute.
16. **`windows_lock_windows`**: Instant workstation lock (`LockWorkStation`).
17. **`windows_shutdown_windows`**, **`windows_restart_windows`**: Guarded power controls (`confirm: true` required).
18. **`windows_run_command`**: Guarded PowerShell execution with destructive command blocking.

---

## 🔒 Security Architecture
- **Localhost Only**: The service binds strictly to `127.0.0.1`.
- **Protected Processes**: Critical Windows system processes (`csrss.exe`, `lsass.exe`, `explorer.exe`, etc.) cannot be killed.
- **Safety Confirmations**: Destructive operations (`delete_file`, `kill_process`, `shutdown_windows`, `restart_windows`, modifying shell commands) require explicit `confirm: true`.
- **No Arbitrary Code Execution**: The LLM does NOT execute arbitrary Python script strings; it only invokes strongly typed, validated tools through the TypeScript dispatcher.
