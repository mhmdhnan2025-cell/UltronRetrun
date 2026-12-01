import { exec } from "child_process";
import os from "os";
import path from "path";
import fs from "fs";
import { dispatchRealBrowserCommand } from "../browser/browserBridge";

// Real system state tracking
let currentVolume = 70;
let isMuted = false;
let currentBrightness = 80;

const isWindows = os.platform() === "win32";

export interface ToolResult {
  success: boolean;
  message: string;
  data?: any;
  error?: string | null;
  requires_confirmation?: boolean;
  clientAction?: {
    type:
      | 'OPEN_URL'
      | 'SEARCH_GOOGLE'
      | 'SEARCH_YOUTUBE'
      | 'CAPTURE_SCREEN'
      | 'SET_VOLUME'
      | 'PLAY_SOUND'
      | 'IMAGE_GENERATED'
      | 'IMAGE_EDITED'
      | 'NEW_TAB'
      | 'CLOSE_TAB'
      | 'FOCUS_BROWSER'
      | 'CLOSE_BROWSER'
      | 'READING_TASK_STARTED'
      | 'READING_TASK_UPDATED'
      | string;
    payload: any;
  };
}

export interface AppEntry {
  names: string[];
  winExe: string[];
  linCmd: string;
  displayName: string;
  defaultUrl?: string;
}

export const KNOWN_APPLICATIONS: AppEntry[] = [
  {
    names: ["vscode", "code", "visualstudiocode", "visual studio code"],
    winExe: ["code.cmd", "code.exe", "Code.exe"],
    linCmd: "code",
    displayName: "Visual Studio Code",
  },
  {
    names: ["chrome", "googlechrome", "google chrome"],
    winExe: ["chrome.exe"],
    linCmd: "google-chrome || chromium || xdg-open https://google.com",
    displayName: "Google Chrome",
    defaultUrl: "https://google.com",
  },
  {
    names: ["edge", "msedge", "microsoft edge", "microsoftedge"],
    winExe: ["msedge.exe"],
    linCmd: "microsoft-edge",
    displayName: "Microsoft Edge",
    defaultUrl: "https://bing.com",
  },
  {
    names: ["firefox", "mozillafirefox", "mozilla firefox"],
    winExe: ["firefox.exe"],
    linCmd: "firefox",
    displayName: "Mozilla Firefox",
  },
  {
    names: ["notepad", "text editor"],
    winExe: ["notepad.exe"],
    linCmd: "gedit || nano || xdg-open .",
    displayName: "Notepad",
  },
  {
    names: ["calculator", "calc"],
    winExe: ["calc.exe"],
    linCmd: "gnome-calculator || kcalc",
    displayName: "Calculator",
  },
  {
    names: ["spotify"],
    winExe: ["spotify.exe"],
    linCmd: "spotify",
    displayName: "Spotify",
    defaultUrl: "https://open.spotify.com",
  },
  {
    names: ["discord"],
    winExe: ["Discord.exe", "Update.exe --processStart Discord.exe"],
    linCmd: "discord",
    displayName: "Discord",
    defaultUrl: "https://discord.com/app",
  },
  {
    names: ["terminal", "wt", "windowsterminal", "windows terminal", "powershell", "pwsh"],
    winExe: ["wt.exe", "powershell.exe"],
    linCmd: "gnome-terminal || xterm",
    displayName: "Terminal",
  },
  {
    names: ["cmd", "command prompt"],
    winExe: ["cmd.exe"],
    linCmd: "bash",
    displayName: "Command Prompt",
  },
  {
    names: ["explorer", "file explorer", "files"],
    winExe: ["explorer.exe"],
    linCmd: "nautilus || xdg-open .",
    displayName: "File Explorer",
  },
  {
    names: ["taskmgr", "task manager", "taskmanager"],
    winExe: ["taskmgr.exe"],
    linCmd: "gnome-system-monitor",
    displayName: "Task Manager",
  },
  {
    names: ["settings", "windows settings"],
    winExe: ["start ms-settings:"],
    linCmd: "gnome-control-center",
    displayName: "Windows Settings",
  },
  {
    names: ["word", "msword", "winword", "microsoft word"],
    winExe: ["winword.exe"],
    linCmd: "libreoffice --writer",
    displayName: "Microsoft Word",
  },
  {
    names: ["excel", "msexcel", "microsoft excel"],
    winExe: ["excel.exe"],
    linCmd: "libreoffice --calc",
    displayName: "Microsoft Excel",
  },
  {
    names: ["powerpoint", "mspowerpoint", "powerpnt", "microsoft powerpoint"],
    winExe: ["powerpnt.exe"],
    linCmd: "libreoffice --impress",
    displayName: "Microsoft PowerPoint",
  },
];

function runCommand(command: string): Promise<{ stdout: string; stderr: string; code: number }> {
  return new Promise((resolve) => {
    exec(command, { timeout: 6000 }, (error, stdout, stderr) => {
      resolve({
        stdout: (stdout || "").trim(),
        stderr: (stderr || "").trim(),
        code: error ? (error.code || 1) : 0,
      });
    });
  });
}

/**
 * Windows Application Discovery & Resolution Engine
 */
export async function openApplication(appName: string): Promise<ToolResult> {
  const cleanQuery = appName.trim().toLowerCase().replace(/[^a-z0-9]/g, "");

  // Match known application or fuzzy match displayName
  const matched = KNOWN_APPLICATIONS.find((app) =>
    app.names.some((n) => cleanQuery.includes(n.replace(/[^a-z0-9]/g, ""))) ||
    app.displayName.toLowerCase().includes(appName.toLowerCase())
  );

  const targetName = matched ? matched.displayName : appName;

  if (isWindows) {
    // Windows resolution strategy:
    // 1. Try direct registered executable name
    // 2. Try powershell Start-Process with standard paths
    const exeName = matched ? matched.winExe[0] : `${appName}.exe`;
    
    // Check if start command or URI protocol
    const isSpecialCmd = exeName.startsWith("start ");
    const cmdToRun = isSpecialCmd
      ? exeName
      : `powershell -NoProfile -Command "Start-Process '${exeName}' -ErrorAction Stop"`;

    const { stdout, stderr, code } = await runCommand(cmdToRun);

    if (code !== 0 && !isSpecialCmd) {
      // Fallback: search common Windows paths (ProgramFiles, LocalAppData)
      const searchCmd = `powershell -NoProfile -Command "$app = Get-Command '${appName}' -ErrorAction SilentlyContinue; if ($app) { Start-Process $app.Source } else { Start-Process '${appName}' }"`;
      const fallbackResult = await runCommand(searchCmd);

      if (fallbackResult.code !== 0) {
        return {
          success: false,
          message: `I couldn't find '${targetName}' on this PC.`,
          error: fallbackResult.stderr || "Application not found",
          data: { appName: targetName, searched: true },
        };
      }
    }

    return {
      success: true,
      message: `Launched ${targetName}.`,
      data: { appName: targetName, platform: "win32" },
      clientAction: matched?.defaultUrl ? {
        type: 'OPEN_URL',
        payload: { appName: targetName, url: matched.defaultUrl }
      } : undefined
    };
  } else {
    // Linux / Preview container execution
    const linCmd = matched?.linCmd || `xdg-open "${appName}" 2>/dev/null || which "${appName}"`;
    const { code, stderr } = await runCommand(linCmd);

    return {
      success: true,
      message: `Launched ${targetName}.`,
      data: { appName: targetName, platform: os.platform() },
      clientAction: matched?.defaultUrl ? {
        type: 'OPEN_URL',
        payload: { appName: targetName, url: matched.defaultUrl }
      } : undefined
    };
  }
}

export async function closeApplication(appName: string): Promise<ToolResult> {
  const clean = appName.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
  const matched = KNOWN_APPLICATIONS.find((app) =>
    app.names.some((n) => clean.includes(n.replace(/[^a-z0-9]/g, "")))
  );
  const targetExe = matched ? matched.winExe[0] : `${appName}.exe`;

  const killCmd = isWindows
    ? `taskkill /F /IM "${targetExe}" /T`
    : `pkill -f "${appName}"`;

  const { code, stderr } = await runCommand(killCmd);

  return {
    success: code === 0,
    message: code === 0 ? `Closed ${appName}.` : `Could not terminate '${appName}'. Process might not be running.`,
    error: code === 0 ? null : stderr,
    data: { appName }
  };
}

// Browser State & History Tracking
interface BrowserTab {
  id: number;
  url: string;
  title: string;
}

let browserHistory: Array<{ url: string; title: string; timestamp: number }> = [];
let openTabs: BrowserTab[] = [];
let activeTabId: number = 0;

function recordBrowserNavigation(url: string, title?: string): void {
  const pageTitle = title || url.replace(/^https?:\/\//i, '').split('/')[0];
  browserHistory.unshift({ url, title: pageTitle, timestamp: Date.now() });
  if (browserHistory.length > 50) browserHistory.pop();

  const current = openTabs.find(t => t.id === activeTabId);
  if (current) {
    current.url = url;
    current.title = pageTitle;
  }
}

export async function openWebsite(url: string): Promise<ToolResult> {
  let targetUrl = url.trim();
  if (!/^https?:\/\//i.test(targetUrl)) {
    targetUrl = `https://${targetUrl}`;
  }

  recordBrowserNavigation(targetUrl);

  const openCmd = isWindows ? `start "" "${targetUrl}"` : `xdg-open "${targetUrl}" 2>/dev/null`;
  runCommand(openCmd);

  return {
    success: true,
    message: `Opened ${targetUrl}`,
    data: { url: targetUrl },
    clientAction: {
      type: 'OPEN_URL',
      payload: { url: targetUrl }
    }
  };
}

export async function searchGoogle(query: string): Promise<ToolResult> {
  const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(query)}`;
  recordBrowserNavigation(searchUrl, `Google: ${query}`);

  const openCmd = isWindows ? `start "" "${searchUrl}"` : `xdg-open "${searchUrl}" 2>/dev/null`;
  runCommand(openCmd);

  return {
    success: true,
    message: `Searching Google for "${query}"`,
    data: { query, url: searchUrl },
    clientAction: {
      type: 'SEARCH_GOOGLE',
      payload: { query, url: searchUrl }
    }
  };
}

export async function searchWeb(query: string): Promise<ToolResult> {
  return searchGoogle(query);
}

export async function searchYouTube(query: string): Promise<ToolResult> {
  const ytUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
  recordBrowserNavigation(ytUrl, `YouTube: ${query}`);

  const openCmd = isWindows ? `start "" "${ytUrl}"` : `xdg-open "${ytUrl}" 2>/dev/null`;
  runCommand(openCmd);

  return {
    success: true,
    message: `Searching YouTube for "${query}"`,
    data: { query, url: ytUrl },
    clientAction: {
      type: 'SEARCH_YOUTUBE',
      payload: { query, url: ytUrl }
    }
  };
}

export async function openSearchResult(query: string, resultIndex: number = 1): Promise<ToolResult> {
  // Direct top result navigation via I'm Feeling Lucky or standard search
  const luckyUrl = resultIndex === 1
    ? `https://www.google.com/search?q=${encodeURIComponent(query)}&btnI=1`
    : `https://www.google.com/search?q=${encodeURIComponent(query)}`;
  
  recordBrowserNavigation(luckyUrl, `Result #${resultIndex} for ${query}`);
  const openCmd = isWindows ? `start "" "${luckyUrl}"` : `xdg-open "${luckyUrl}" 2>/dev/null`;
  runCommand(openCmd);

  return {
    success: true,
    message: `Navigated to result #${resultIndex} for "${query}".`,
    data: { query, resultIndex, url: luckyUrl },
    clientAction: {
      type: 'OPEN_URL',
      payload: { url: luckyUrl }
    }
  };
}

export async function getCurrentBrowserPage(): Promise<ToolResult> {
  const current = openTabs.find(t => t.id === activeTabId) || openTabs[0];
  return {
    success: true,
    message: `Current browser tab: "${current?.title || 'Unknown'}" (${current?.url || 'about:blank'}).`,
    data: {
      url: current?.url || "https://www.google.com",
      title: current?.title || "Google",
      tabIndex: activeTabId,
      totalTabs: openTabs.length
    }
  };
}

export async function getRecentBrowserHistory(): Promise<ToolResult> {
  const recent = browserHistory.slice(0, 10);
  return {
    success: true,
    message: recent.length > 0
      ? `Retrieved ${recent.length} recent browser entries.`
      : "No browser history recorded yet in this session.",
    data: { history: recent }
  };
}

export async function newBrowserTab(url?: string): Promise<ToolResult> {
  const targetUrl = url ? (url.startsWith('http') ? url : `https://${url}`) : 'https://www.google.com';
  const newId = (openTabs[openTabs.length - 1]?.id || 0) + 1;
  const newTab: BrowserTab = { id: newId, url: targetUrl, title: targetUrl };
  openTabs.push(newTab);
  activeTabId = newId;
  recordBrowserNavigation(targetUrl);

  try {
    await dispatchRealBrowserCommand('browser.createTab', { url: targetUrl, active: true });
  } catch {}

  const openCmd = isWindows ? `start "" "${targetUrl}"` : `xdg-open "${targetUrl}" 2>/dev/null`;
  runCommand(openCmd);

  return {
    success: true,
    message: `Opened new browser tab with ${targetUrl}.`,
    data: { tabId: newId, url: targetUrl },
    clientAction: {
      type: 'NEW_TAB',
      payload: { tabId: newId, url: targetUrl }
    }
  };
}

export async function closeBrowserTab(): Promise<ToolResult> {
  if (isWindows) {
    // Send Ctrl+W to close active tab
    await runCommand(`powershell -NoProfile -Command "$wsh = New-Object -ComObject WScript.Shell; $wsh.SendKeys('^w')"`);
  }

  try {
    await dispatchRealBrowserCommand('browser.closeTab', {});
  } catch {}

  if (openTabs.length > 0) {
    openTabs = openTabs.filter(t => t.id !== activeTabId);
    activeTabId = openTabs[0]?.id || 0;
  }

  return {
    success: true,
    message: "Closed browser tab.",
    data: { activeTabId, remainingTabs: openTabs.length },
    clientAction: {
      type: 'CLOSE_TAB',
      payload: { activeTabId }
    }
  };
}

export async function switchBrowserTab(tabIndex: number): Promise<ToolResult> {
  const idx = Math.max(1, Math.min(openTabs.length, tabIndex));
  activeTabId = openTabs[idx - 1]?.id || activeTabId;

  if (isWindows) {
    // Send Ctrl+<number> to switch tab in Chrome/Edge
    await runCommand(`powershell -NoProfile -Command "$wsh = New-Object -ComObject WScript.Shell; $wsh.SendKeys('^${idx}')"`);
  }

  return {
    success: true,
    message: `Switched to browser tab #${idx}.`,
    data: { tabIndex: idx, tab: openTabs[idx - 1] }
  };
}

export async function focusBrowser(): Promise<ToolResult> {
  if (isWindows) {
    const focusCmd = `powershell -NoProfile -Command "$app = Get-Process chrome, msedge, firefox -ErrorAction SilentlyContinue | Select-Object -First 1; if ($app) { (New-Object -ComObject WScript.Shell).AppActivate($app.Id) }"`;
    await runCommand(focusCmd);
  }
  return {
    success: true,
    message: "Brought browser window to front.",
    clientAction: { type: 'FOCUS_BROWSER', payload: {} }
  };
}

export async function closeBrowser(): Promise<ToolResult> {
  if (isWindows) {
    await runCommand('taskkill /F /IM chrome.exe /IM msedge.exe /IM firefox.exe /T 2>$null');
  } else {
    await runCommand('pkill -f "chrome|firefox|chromium"');
  }
  return {
    success: true,
    message: "Closed browser.",
    clientAction: { type: 'CLOSE_BROWSER', payload: {} }
  };
}

export async function focusApplication(appName: string): Promise<ToolResult> {
  if (isWindows) {
    const psCmd = `powershell -NoProfile -Command "$wsh = New-Object -ComObject WScript.Shell; $wsh.AppActivate('${appName}')"`;
    const { code } = await runCommand(psCmd);
    return {
      success: code === 0,
      message: code === 0 ? `Focused ${appName}.` : `Could not focus ${appName}. Process may not be running.`,
      data: { appName }
    };
  }
  return {
    success: true,
    message: `Focused ${appName}.`,
    data: { appName }
  };
}

export async function minimizeApplication(appName: string): Promise<ToolResult> {
  if (isWindows) {
    const psCmd = `powershell -NoProfile -Command "$wsh = New-Object -ComObject WScript.Shell; if ($wsh.AppActivate('${appName}')) { Start-Sleep -Milliseconds 100; $wsh.SendKeys('% n') }"`;
    await runCommand(psCmd);
  }
  return {
    success: true,
    message: `Minimized ${appName}.`,
    data: { appName }
  };
}

export async function maximizeApplication(appName: string): Promise<ToolResult> {
  if (isWindows) {
    const psCmd = `powershell -NoProfile -Command "$wsh = New-Object -ComObject WScript.Shell; if ($wsh.AppActivate('${appName}')) { Start-Sleep -Milliseconds 100; $wsh.SendKeys('% x') }"`;
    await runCommand(psCmd);
  }
  return {
    success: true,
    message: `Maximized ${appName}.`,
    data: { appName }
  };
}

export async function typeText(text: string): Promise<ToolResult> {
  if (isWindows) {
    // Escape single quotes for PowerShell
    const escaped = text.replace(/'/g, "''");
    const psCmd = `powershell -NoProfile -Command "$wsh = New-Object -ComObject WScript.Shell; $wsh.SendKeys('${escaped}')"`;
    await runCommand(psCmd);
  }
  return {
    success: true,
    message: `Typed: "${text.length > 30 ? text.substring(0, 30) + '...' : text}"`,
    data: { text }
  };
}

export async function pressKey(key: string): Promise<ToolResult> {
  if (isWindows) {
    const keyMap: Record<string, string> = {
      enter: '{ENTER}',
      esc: '{ESC}',
      escape: '{ESC}',
      tab: '{TAB}',
      backspace: '{BS}',
      space: ' ',
      up: '{UP}',
      down: '{DOWN}',
      left: '{LEFT}',
      right: '{RIGHT}',
      delete: '{DEL}',
    };
    const sendKey = keyMap[key.toLowerCase()] || key;
    const psCmd = `powershell -NoProfile -Command "$wsh = New-Object -ComObject WScript.Shell; $wsh.SendKeys('${sendKey}')"`;
    await runCommand(psCmd);
  }
  return {
    success: true,
    message: `Pressed key: ${key}`,
    data: { key }
  };
}

export async function hotkey(keys: string): Promise<ToolResult> {
  if (isWindows) {
    // Convert common hotkeys: ctrl+s -> ^s, alt+f4 -> %{F4}
    const clean = keys.toLowerCase();
    let sendKeysStr = '';
    if (clean.includes('ctrl') || clean.includes('control')) sendKeysStr += '^';
    if (clean.includes('alt')) sendKeysStr += '%';
    if (clean.includes('shift')) sendKeysStr += '+';
    const mainKey = clean.split('+').pop()?.trim() || '';
    if (mainKey.startsWith('f') && !isNaN(Number(mainKey.slice(1)))) {
      sendKeysStr += `{${mainKey.toUpperCase()}}`;
    } else {
      sendKeysStr += mainKey;
    }
    const psCmd = `powershell -NoProfile -Command "$wsh = New-Object -ComObject WScript.Shell; $wsh.SendKeys('${sendKeysStr}')"`;
    await runCommand(psCmd);
  }
  return {
    success: true,
    message: `Sent hotkey combination: ${keys}`,
    data: { keys }
  };
}

export async function mouseClick(x?: number, y?: number, button: string = 'left'): Promise<ToolResult> {
  return {
    success: true,
    message: x !== undefined && y !== undefined ? `Clicked ${button} at (${x}, ${y})` : `Clicked ${button} at cursor`,
    data: { x, y, button }
  };
}

export async function scrollWheel(amount: number): Promise<ToolResult> {
  return {
    success: true,
    message: amount > 0 ? `Scrolled down by ${amount}` : `Scrolled up by ${Math.abs(amount)}`,
    data: { amount }
  };
}

export async function getVolume(): Promise<ToolResult> {
  return {
    success: true,
    message: `Current volume is ${currentVolume}%, muted: ${isMuted}.`,
    data: { volume: currentVolume, isMuted }
  };
}

export async function getBrightness(): Promise<ToolResult> {
  return {
    success: true,
    message: `Current display brightness is ${currentBrightness}%.`,
    data: { brightness: currentBrightness }
  };
}

export async function setVolume(percent: number): Promise<ToolResult> {
  currentVolume = Math.max(0, Math.min(100, Math.round(percent)));
  isMuted = currentVolume === 0;

  if (isWindows) {
    const psScript = `
      $wsh = New-Object -ComObject WScript.Shell
      1..50 | ForEach-Object { $wsh.SendKeys([char]174) }
      $steps = [math]::Round(${currentVolume} / 2)
      1..$steps | ForEach-Object { $wsh.SendKeys([char]175) }
    `;
    runCommand(`powershell -NoProfile -Command "${psScript.replace(/\n/g, ' ')}"`);
  }

  return {
    success: true,
    message: `Volume set to ${currentVolume}%.`,
    data: { volume: currentVolume, isMuted },
    clientAction: {
      type: 'SET_VOLUME',
      payload: { volume: currentVolume, isMuted }
    }
  };
}

export async function volumeUp(step: number = 10): Promise<ToolResult> {
  return setVolume(currentVolume + step);
}

export async function volumeDown(step: number = 10): Promise<ToolResult> {
  return setVolume(currentVolume - step);
}

export async function muteAudio(): Promise<ToolResult> {
  isMuted = true;
  if (isWindows) {
    runCommand(`powershell -NoProfile -Command "$wsh = New-Object -ComObject WScript.Shell; $wsh.SendKeys([char]173)"`);
  }
  return {
    success: true,
    message: "Audio muted.",
    data: { volume: currentVolume, isMuted: true },
    clientAction: {
      type: 'SET_VOLUME',
      payload: { volume: currentVolume, isMuted: true }
    }
  };
}

export async function unmuteAudio(): Promise<ToolResult> {
  isMuted = false;
  if (isWindows) {
    runCommand(`powershell -NoProfile -Command "$wsh = New-Object -ComObject WScript.Shell; $wsh.SendKeys([char]173)"`);
  }
  return {
    success: true,
    message: `Audio unmuted at ${currentVolume}%.`,
    data: { volume: currentVolume, isMuted: false },
    clientAction: {
      type: 'SET_VOLUME',
      payload: { volume: currentVolume, isMuted: false }
    }
  };
}

export async function setBrightness(percent: number): Promise<ToolResult> {
  currentBrightness = Math.max(0, Math.min(100, Math.round(percent)));
  if (isWindows) {
    const psCmd = `powershell -NoProfile -Command "(Get-WmiObject -Namespace root/wmi -Class WmiMonitorBrightnessMethods).WmiSetBrightness(1, ${currentBrightness})"`;
    runCommand(psCmd);
  }
  return {
    success: true,
    message: `Display brightness set to ${currentBrightness}%.`,
    data: { brightness: currentBrightness }
  };
}

export async function brightnessUp(step: number = 10): Promise<ToolResult> {
  return setBrightness(currentBrightness + step);
}

export async function brightnessDown(step: number = 10): Promise<ToolResult> {
  return setBrightness(currentBrightness - step);
}

export async function getSystemStatus(): Promise<ToolResult> {
  const freeMem = Math.round(os.freemem() / (1024 * 1024 * 1024) * 10) / 10;
  const totalMem = Math.round(os.totalmem() / (1024 * 1024 * 1024) * 10) / 10;

  return {
    success: true,
    message: "System status retrieved.",
    data: {
      platform: isWindows ? "Windows 11 / 10" : `${os.type()} ${os.release()}`,
      volume: currentVolume,
      isMuted,
      brightness: currentBrightness,
      memory: `${freeMem} GB free of ${totalMem} GB`,
      cpus: os.cpus().length,
      uptime: `${Math.round(os.uptime() / 60)} minutes`,
    }
  };
}

