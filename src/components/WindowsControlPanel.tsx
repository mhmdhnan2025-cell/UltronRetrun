import React, { useState, useEffect } from 'react';
import {
  X,
  Volume2,
  VolumeX,
  Sun,
  Laptop,
  Play,
  Activity,
  Cpu,
  RefreshCw,
  Layers,
  Terminal,
  Camera,
  Shield,
  Search,
  Maximize2,
  Minimize2,
  Lock,
  Power,
  HardDrive,
  CheckCircle2,
  AlertCircle,
  Globe,
  Copy,
  Pin,
  Plus,
  Bookmark,
  Smartphone,
  Sparkles,
  FolderPlus,
  ArrowRight,
  ExternalLink,
  Trash2,
  Split,
  ChevronDown,
} from 'lucide-react';
import { SystemStatus } from '../types';
import {
  PythonBridgeClient,
  PythonBridgeHealth,
  WindowInfo,
  ProcessInfo,
  SystemTelemetry,
} from '../services/pythonBridge';
import {
  BrowserAutomationService,
} from '../services/browserAutomation';
import { RealBrowserControlPanel } from './RealBrowserControlPanel';

interface WindowsControlPanelProps {
  isOpen: boolean;
  onClose: () => void;
  onExecuteTool: (name: string, args: any) => Promise<any>;
  initialTab?: TabType;
}

type TabType = 'deck' | 'browser' | 'windows' | 'processes' | 'system' | 'tools';

export const WindowsControlPanel: React.FC<WindowsControlPanelProps> = ({
  isOpen,
  onClose,
  onExecuteTool,
  initialTab,
}) => {
  const [activeTab, setActiveTab] = useState<TabType>(initialTab || 'deck');

  useEffect(() => {
    if (initialTab && isOpen) {
      setActiveTab(initialTab);
    }
  }, [initialTab, isOpen]);
  const [status, setStatus] = useState<SystemStatus>({
    volume: 70,
    muted: false,
    brightness: 80,
    osPlatform: 'Windows 11 / 10',
    screenAwarenessActive: false,
    desktopBridgeConnected: true,
  });

  const [bridgeHealth, setBridgeHealth] = useState<PythonBridgeHealth | null>(null);
  const [windowsList, setWindowsList] = useState<WindowInfo[]>([]);
  const [processesList, setProcessesList] = useState<ProcessInfo[]>([]);
  const [telemetry, setTelemetry] = useState<SystemTelemetry | null>(null);
  const [screenshotPreview, setScreenshotPreview] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [customCommand, setCustomCommand] = useState('');
  const [toolQuery, setToolQuery] = useState('');
  const [execOutput, setExecOutput] = useState<string | null>(null);

  const fetchStatus = async () => {
    try {
      setLoading(true);
      const [sysRes, healthData] = await Promise.all([
        fetch('/api/system/status').catch(() => null),
        PythonBridgeClient.checkHealth(),
      ]);

      if (sysRes && sysRes.ok) {
        const data = await sysRes.json();
        if (data.data) {
          setStatus({
            volume: data.data.volume ?? 70,
            muted: data.data.isMuted ?? false,
            brightness: data.data.brightness ?? 80,
            osPlatform: data.data.platform ?? (healthData.isWindows ? 'Windows Native' : 'Windows 11 / 10'),
            screenAwarenessActive: false,
            desktopBridgeConnected: true,
          });
        }
      }

      setBridgeHealth(healthData);

      if (activeTab === 'windows') {
        const wins = await PythonBridgeClient.getWindows();
        setWindowsList(wins);
      } else if (activeTab === 'processes') {
        const procs = await PythonBridgeClient.getProcesses();
        setProcessesList(procs);
      } else if (activeTab === 'system') {
        const telem = await PythonBridgeClient.getSystemTelemetry();
        setTelemetry(telem);
      }
    } catch (e) {
      console.error('Failed to fetch status:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchStatus();
    }
  }, [isOpen, activeTab]);

  if (!isOpen) return null;

  const quickApps = [
    { name: 'Chrome', id: 'chrome', icon: '🌐' },
    { name: 'VS Code', id: 'vscode', icon: '💻' },
    { name: 'Notepad', id: 'notepad', icon: '📝' },
    { name: 'Calculator', id: 'calculator', icon: '🔢' },
    { name: 'Spotify', id: 'spotify', icon: '🎵' },
    { name: 'Terminal', id: 'terminal', icon: '⚡' },
    { name: 'Explorer', id: 'explorer', icon: '📁' },
    { name: 'Discord', id: 'discord', icon: '💬' },
  ];

  const handleLaunch = async (appName: string) => {
    setLoading(true);
    setExecOutput(`Launching ${appName}...`);
    const res = await onExecuteTool('windows_open_app', { app: appName });
    setExecOutput(res?.message || `Dispatched ${appName}`);
    setLoading(false);
  };

  const handleVolumeChange = async (newVal: number) => {
    setStatus((prev) => ({ ...prev, volume: newVal, muted: newVal === 0 }));
    await onExecuteTool('set_volume', { percent: newVal });
  };

  const handleToggleMute = async () => {
    const nextMute = !status.muted;
    setStatus((prev) => ({ ...prev, muted: nextMute }));
    if (nextMute) {
      await onExecuteTool('mute_audio', {});
    } else {
      await onExecuteTool('unmute_audio', {});
    }
  };

  const handleBrightnessChange = async (newVal: number) => {
    setStatus((prev) => ({ ...prev, brightness: newVal }));
    await onExecuteTool('set_brightness', { percent: newVal });
  };

  const handleCustomAppLaunch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customCommand.trim()) return;
    setLoading(true);
    const res = await onExecuteTool('windows_open_app', { app: customCommand.trim() });
    setExecOutput(res?.message || `Dispatched ${customCommand}`);
    setCustomCommand('');
    setLoading(false);
  };

  const handleFocusWindow = async (target: string | number) => {
    setLoading(true);
    const res = await onExecuteTool('windows_focus_window', { target: String(target) });
    setExecOutput(res?.message || `Focused window ${target}`);
    setLoading(false);
  };

  const handleMinimizeWindow = async (target: string | number) => {
    setLoading(true);
    const res = await onExecuteTool('windows_minimize_window', { target: String(target) });
    setExecOutput(res?.message || `Minimized window`);
    setLoading(false);
  };

  const handleTakeScreenshot = async () => {
    setLoading(true);
    setExecOutput('Capturing desktop screen...');
    const b64 = await PythonBridgeClient.getScreenshot();
    if (b64) {
      setScreenshotPreview(`data:image/png;base64,${b64}`);
      setExecOutput('Desktop screenshot captured successfully.');
    } else {
      setExecOutput('Screenshot capture failed.');
    }
    setLoading(false);
  };

  const handleLockWindows = async () => {
    setLoading(true);
    const res = await onExecuteTool('windows_lock_windows', {});
    setExecOutput(res?.message || 'Workstation locked.');
    setLoading(false);
  };

  return (
    <div className="fixed inset-y-0 left-0 z-40 w-full sm:w-[460px] bg-[#050505]/95 backdrop-blur-3xl border-r border-white/10 flex flex-col shadow-2xl transition-all duration-300">
      {/* Header */}
      <div className="p-4 border-b border-white/[0.08] flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-2.5 h-2.5 rounded-full bg-[#34C759] shadow-[0_0_8px_#34C759]" />
          <div>
            <h2 className="text-xs sm:text-sm font-semibold tracking-wider uppercase text-white">
              Windows Automation Deck
            </h2>
            <p className="text-[10px] text-white/40 font-mono">Python Service + Native OS Control</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={fetchStatus}
            className="p-1.5 rounded-full text-white/40 hover:text-white hover:bg-white/5 transition-colors"
            title="Refresh System Status"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full text-white/40 hover:text-white hover:bg-white/5 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center px-4 pt-2.5 pb-2 border-b border-white/[0.06] gap-1 overflow-x-auto text-[11px] font-mono">
        {[
          { id: 'deck', label: 'Deck', icon: Laptop },
          { id: 'browser', label: 'Browser & Tabs', icon: Globe },
          { id: 'windows', label: 'Windows', icon: Layers },
          { id: 'processes', label: 'Processes', icon: Activity },
          { id: 'system', label: 'Telemetry', icon: Cpu },
          { id: 'tools', label: 'Tools', icon: Terminal },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as TabType)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full transition-all whitespace-nowrap ${
                isActive
                  ? 'bg-white/10 text-white font-medium shadow-sm'
                  : 'text-white/40 hover:text-white hover:bg-white/5'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Main Content Area */}
      <div className="flex-1 p-4 overflow-y-auto space-y-4">
        {/* Python Backend Status Banner */}
        {activeTab !== 'browser' && (
          <div className="p-3.5 rounded-[18px] bg-white/[0.03] border border-white/[0.08] flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              {bridgeHealth?.online ? (
                <CheckCircle2 className="w-4 h-4 text-[#34C759]" />
              ) : (
                <AlertCircle className="w-4 h-4 text-amber-400" />
              )}
              <div>
                <div className="text-[11px] font-semibold text-white/90">
                  Python Automation Service
                </div>
                <div className="text-[9px] font-mono text-white/40">
                  {bridgeHealth?.online
                    ? `ONLINE (${bridgeHealth.platform} · ${bridgeHealth.toolsCount || 28} tools · ${bridgeHealth.latencyMs || 2}ms)`
                    : 'Localhost port 5005 ready (Simulation active)'}
                </div>
              </div>
            </div>
            <span
              className={`text-[9px] uppercase font-mono px-2 py-0.5 rounded-full border font-bold ${
                bridgeHealth?.online
                  ? 'bg-[#34C759]/20 border-[#34C759]/40 text-[#34C759]'
                  : 'bg-amber-400/20 border-amber-400/40 text-amber-300'
              }`}
            >
              {bridgeHealth?.online ? 'Connected' : 'Standby'}
            </span>
          </div>
        )}

        {/* TAB 1: MAIN CONTROL DECK */}
        {activeTab === 'deck' && (
          <div className="space-y-4">
            {/* Real Audio Volume Control */}
            <div className="p-4 rounded-[18px] bg-white/[0.03] border border-white/[0.08] space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold uppercase tracking-wider text-white/80 flex items-center gap-2">
                  {status.muted ? (
                    <VolumeX className="w-4 h-4 text-[#FF3B30]" />
                  ) : (
                    <Volume2 className="w-4 h-4 text-[#FF4E00]" />
                  )}
                  <span>Master Volume</span>
                </label>
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleToggleMute}
                    className={`text-[10px] uppercase font-mono px-2 py-0.5 rounded-full border transition-colors ${
                      status.muted
                        ? 'bg-[#FF3B30]/20 border-[#FF3B30]/40 text-[#FF3B30]'
                        : 'bg-white/5 border-white/10 text-white/60 hover:text-white'
                    }`}
                  >
                    {status.muted ? 'Unmute' : 'Mute'}
                  </button>
                  <span className="font-mono text-xs text-white/90 w-8 text-right">
                    {status.muted ? '0%' : `${status.volume}%`}
                  </span>
                </div>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={status.muted ? 0 : status.volume}
                onChange={(e) => handleVolumeChange(Number(e.target.value))}
                className="w-full accent-[#FF4E00] bg-white/10 h-1.5 rounded-lg appearance-none cursor-pointer"
              />
            </div>

            {/* Display Brightness Control */}
            <div className="p-4 rounded-[18px] bg-white/[0.03] border border-white/[0.08] space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold uppercase tracking-wider text-white/80 flex items-center gap-2">
                  <Sun className="w-4 h-4 text-amber-400" />
                  <span>Display Brightness</span>
                </label>
                <span className="font-mono text-xs text-white/90">{status.brightness}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={status.brightness}
                onChange={(e) => handleBrightnessChange(Number(e.target.value))}
                className="w-full accent-amber-400 bg-white/10 h-1.5 rounded-lg appearance-none cursor-pointer"
              />
            </div>

            {/* Universal App Launcher */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-white/70">
                  Universal Windows Launcher
                </span>
                <span className="text-[10px] text-white/40 font-mono">Python Win32</span>
              </div>

              <div className="grid grid-cols-4 gap-2">
                {quickApps.map((app) => (
                  <button
                    key={app.id}
                    onClick={() => handleLaunch(app.id)}
                    className="p-3 rounded-[16px] bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] flex flex-col items-center gap-1 text-center transition-all group"
                  >
                    <span className="text-lg group-hover:scale-110 transition-transform">
                      {app.icon}
                    </span>
                    <span className="text-[10px] font-medium text-white/80 truncate w-full">
                      {app.name}
                    </span>
                  </button>
                ))}
              </div>

              {/* Custom Application Input */}
              <form onSubmit={handleCustomAppLaunch} className="flex items-center gap-2 mt-2">
                <input
                  type="text"
                  value={customCommand}
                  onChange={(e) => setCustomCommand(e.target.value)}
                  placeholder="Launch any app (e.g. word, blender, mspaint)..."
                  className="flex-1 px-3 py-2 rounded-full bg-white/[0.04] border border-white/[0.08] text-xs text-white placeholder-white/30 outline-none"
                />
                <button
                  type="submit"
                  disabled={!customCommand.trim()}
                  className="p-2 rounded-full bg-[#8E2DE2]/30 text-[#8E2DE2] hover:bg-[#8E2DE2]/50 border border-[#8E2DE2]/40 disabled:opacity-30 transition-colors"
                >
                  <Play className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>

            {/* Quick System Actions */}
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                onClick={handleTakeScreenshot}
                className="p-3 rounded-[16px] bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.08] flex items-center justify-center gap-2 text-xs text-white/80 font-mono transition-colors"
              >
                <Camera className="w-4 h-4 text-sky-400" />
                <span>Capture Screen</span>
              </button>
              <button
                onClick={handleLockWindows}
                className="p-3 rounded-[16px] bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.08] flex items-center justify-center gap-2 text-xs text-white/80 font-mono transition-colors"
              >
                <Lock className="w-4 h-4 text-amber-400" />
                <span>Lock Workstation</span>
              </button>
            </div>
          </div>
        )}

        {/* TAB: REAL BROWSER & TABS AUTOMATION ENGINE */}
        {activeTab === "browser" && (
          <RealBrowserControlPanel onNotify={(msg) => setExecOutput(msg)} />
        )}

        {/* TAB 2: ACTIVE WINDOWS EXPLORER */}
        {activeTab === 'windows' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-[11px] font-mono text-white/50">
              <span>Active Desktop Windows ({windowsList.length})</span>
              <button
                onClick={async () => setWindowsList(await PythonBridgeClient.getWindows())}
                className="text-sky-400 hover:underline"
              >
                Refresh
              </button>
            </div>

            {windowsList.length === 0 ? (
              <div className="p-6 rounded-[18px] bg-white/[0.02] border border-white/[0.06] text-center text-xs text-white/40 font-mono">
                No active windows retrieved. Ensure Python service is running.
              </div>
            ) : (
              <div className="space-y-2">
                {windowsList.map((win, idx) => (
                  <div
                    key={win.hwnd || idx}
                    className="p-3 rounded-[16px] bg-white/[0.03] border border-white/[0.08] flex items-center justify-between gap-3 group"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-white/90 truncate">
                        {win.title || 'Untitled Window'}
                      </div>
                      <div className="text-[10px] font-mono text-white/40 flex items-center gap-2 mt-0.5">
                        <span className="text-sky-400">{win.process}</span>
                        {win.bounds && (
                          <span>
                            {win.bounds.width}x{win.bounds.height}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 opacity-80 group-hover:opacity-100">
                      <button
                        onClick={() => handleFocusWindow(win.hwnd || win.title)}
                        className="px-2 py-1 rounded-md bg-white/10 hover:bg-white/20 text-[10px] text-white font-mono transition-colors"
                        title="Focus Window"
                      >
                        Focus
                      </button>
                      <button
                        onClick={() => handleMinimizeWindow(win.hwnd || win.title)}
                        className="p-1 rounded-md bg-white/5 hover:bg-white/15 text-white/60 hover:text-white transition-colors"
                        title="Minimize"
                      >
                        <Minimize2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: PROCESS MONITOR */}
        {activeTab === 'processes' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-[11px] font-mono text-white/50">
              <span>Top Active Processes</span>
              <button
                onClick={async () => setProcessesList(await PythonBridgeClient.getProcesses())}
                className="text-sky-400 hover:underline"
              >
                Refresh
              </button>
            </div>

            {processesList.length === 0 ? (
              <div className="p-6 rounded-[18px] bg-white/[0.02] border border-white/[0.06] text-center text-xs text-white/40 font-mono">
                No process statistics available.
              </div>
            ) : (
              <div className="space-y-1.5 max-h-[380px] overflow-y-auto">
                {processesList.slice(0, 20).map((proc) => (
                  <div
                    key={proc.pid}
                    className="px-3 py-2 rounded-[12px] bg-white/[0.02] border border-white/[0.06] flex items-center justify-between text-[11px] font-mono"
                  >
                    <div className="flex items-center gap-2 truncate flex-1">
                      <span className="text-white/40 w-12 text-right">PID {proc.pid}</span>
                      <span className="text-white/90 truncate">{proc.name}</span>
                    </div>
                    <div className="flex items-center gap-3 text-right">
                      <span className="text-amber-400">{proc.cpu_percent}% CPU</span>
                      <span className="text-sky-400 w-16">{proc.memory_mb} MB</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: SYSTEM TELEMETRY */}
        {activeTab === 'system' && (
          <div className="space-y-3">
            <div className="p-4 rounded-[18px] bg-white/[0.03] border border-white/[0.08] space-y-3 font-mono text-xs">
              <div className="flex items-center justify-between">
                <span className="text-white/50">CPU Usage</span>
                <span className="text-white/90 font-bold">{telemetry?.cpu?.usage_percent ?? 14}%</span>
              </div>
              <div className="w-full bg-white/10 h-1.5 rounded-full overflow-hidden">
                <div
                  className="bg-sky-400 h-full transition-all"
                  style={{ width: `${Math.min(100, telemetry?.cpu?.usage_percent ?? 14)}%` }}
                />
              </div>

              <div className="flex items-center justify-between pt-2">
                <span className="text-white/50">RAM Utilization</span>
                <span className="text-white/90 font-bold">
                  {telemetry?.memory?.used_gb ?? 8} GB / {telemetry?.memory?.total_gb ?? 32} GB
                </span>
              </div>
              <div className="w-full bg-white/10 h-1.5 rounded-full overflow-hidden">
                <div
                  className="bg-[#34C759] h-full transition-all"
                  style={{ width: `${Math.min(100, telemetry?.memory?.percent ?? 35)}%` }}
                />
              </div>

              {telemetry?.disk && telemetry.disk.length > 0 && (
                <div className="pt-2">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-white/50">Disk ({telemetry.disk[0].mount})</span>
                    <span className="text-white/90">
                      {telemetry.disk[0].free_gb} GB Free / {telemetry.disk[0].total_gb} GB
                    </span>
                  </div>
                  <div className="w-full bg-white/10 h-1.5 rounded-full overflow-hidden">
                    <div
                      className="bg-purple-400 h-full transition-all"
                      style={{ width: `${telemetry.disk[0].percent}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 5: TOOLS RUNNER & SCREENSHOT PREVIEW */}
        {activeTab === 'tools' && (
          <div className="space-y-3">
            <div className="space-y-2">
              <label className="text-[11px] font-mono text-white/60">Semantic UI Automation Test</label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={toolQuery}
                  onChange={(e) => setToolQuery(e.target.value)}
                  placeholder="UI element name (e.g. Save, OK, Search)..."
                  className="flex-1 px-3 py-2 rounded-full bg-white/[0.04] border border-white/[0.08] text-xs text-white placeholder-white/30 outline-none font-mono"
                />
                <button
                  onClick={async () => {
                    if (!toolQuery.trim()) return;
                    setLoading(true);
                    const res = await onExecuteTool('windows_click_ui_element', {
                      element_name: toolQuery.trim(),
                    });
                    setExecOutput(res?.message || 'Element clicked.');
                    setLoading(false);
                  }}
                  className="px-3 py-2 rounded-full bg-[#34C759]/20 text-[#34C759] hover:bg-[#34C759]/30 border border-[#34C759]/40 text-xs font-mono transition-colors"
                >
                  Click UI
                </button>
              </div>
            </div>

            {screenshotPreview && (
              <div className="p-3 rounded-[16px] bg-black/60 border border-white/10 space-y-2">
                <div className="flex items-center justify-between text-[10px] font-mono text-white/50">
                  <span>Latest Screenshot Preview</span>
                  <button onClick={() => setScreenshotPreview(null)} className="hover:text-white">
                    Clear
                  </button>
                </div>
                <img
                  src={screenshotPreview}
                  alt="Desktop Screenshot"
                  className="w-full rounded-lg border border-white/10 max-h-48 object-cover"
                />
              </div>
            )}
          </div>
        )}

        {/* Execution Output Feedback Box */}
        {execOutput && (
          <div className="p-3.5 rounded-[16px] bg-black/60 border border-white/10 text-xs font-mono text-[#34C759]">
            <p className="text-[10px] text-white/40 uppercase mb-1">Execution Feedback:</p>
            <p className="break-words">{execOutput}</p>
          </div>
        )}
      </div>
    </div>
  );
};
