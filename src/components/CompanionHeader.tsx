import React, { useState, useEffect, useRef } from 'react';
import {
  Sliders,
  Settings,
  MessageSquare,
  Plus,
  Sparkles,
  Wand2,
  AlertOctagon,
  Command,
  Activity,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  ShieldCheck,
  AlertTriangle,
  ChevronDown,
  Globe,
  Palette,
  Disc,
  Mail,
  Blocks,
} from 'lucide-react';
import { AssistantEmotion, AssistantState, SystemHealthState, VisualizerTheme } from '../types';
import { systemHealthManager } from '../services/systemHealthManager';
import { SystemHealthPopover } from './SystemHealthPopover';

interface CompanionHeaderProps {
  state: AssistantState;
  emotion: AssistantEmotion;
  screenActive: boolean;
  isConnected: boolean;
  voiceName: string;
  activeConversationTitle?: string;
  onToggleChat: () => void;
  onToggleControls: () => void;
  onOpenSettings: () => void;
  onOpenImageStudio?: () => void;
  onOpenBrowserAgent?: () => void;
  onOpenEmailHub?: () => void;
  onOpenPlugins?: () => void;
  onNewChat: () => void;
  onEmergencyStop: () => void;
  unreadCount?: number;
  appTheme?: 'default' | 'dark_aura';
  onToggleAppTheme?: () => void;
  visualizerTheme?: VisualizerTheme;
  onSelectVisualizerTheme?: (theme: VisualizerTheme) => void;
}

export const CompanionHeader: React.FC<CompanionHeaderProps> = ({
  state,
  emotion,
  screenActive,
  isConnected,
  voiceName,
  activeConversationTitle,
  onToggleChat,
  onToggleControls,
  onOpenSettings,
  onOpenImageStudio,
  onOpenBrowserAgent,
  onOpenEmailHub,
  onOpenPlugins,
  onNewChat,
  onEmergencyStop,
  unreadCount = 0,
  appTheme = 'default',
  onToggleAppTheme,
  visualizerTheme = 'obsidian_noir',
  onSelectVisualizerTheme,
}) => {
  const [health, setHealth] = useState<SystemHealthState>(systemHealthManager.getState());
  const [showDiagnostics, setShowDiagnostics] = useState(false);
  const [showGalaxyMenu, setShowGalaxyMenu] = useState(false);
  const healthRef = useRef<HTMLDivElement>(null);
  const galaxyMenuRef = useRef<HTMLDivElement>(null);
  const healthPopoverRef = useRef<HTMLDivElement>(null);
  const galaxyPopoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const unsubscribe = systemHealthManager.subscribe((newHealth) => {
      setHealth(newHealth);
    });
    return () => {
      unsubscribe();
    };
  }, []);

  // Close diagnostics popover on click outside or escape
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (healthRef.current && !healthRef.current.contains(e.target as Node) && !healthPopoverRef.current?.contains(e.target as Node)) {
        setShowDiagnostics(false);
      }
      if (galaxyMenuRef.current && !galaxyMenuRef.current.contains(e.target as Node) && !galaxyPopoverRef.current?.contains(e.target as Node)) {
        setShowGalaxyMenu(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowDiagnostics(false);
        setShowGalaxyMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const getSystemStatus = () => {
    switch (state) {
      case 'LISTENING':
        return {
          dotClass: 'bg-[#34C759] shadow-[0_0_12px_#34C759]',
          text: 'LISTENING',
        };
      case 'UNDERSTANDING':
        return {
          dotClass: 'bg-[#8E2DE2] shadow-[0_0_12px_#8E2DE2]',
          text: 'PROCESSING',
        };
      case 'EXECUTING':
        return {
          dotClass: 'bg-[#FF4E00] shadow-[0_0_12px_#FF4E00]',
          text: 'EXECUTING TOOL',
        };
      case 'SPEAKING':
        return {
          dotClass: 'bg-[#FF4E00] shadow-[0_0_14px_#FF4E00] animate-pulse',
          text: 'SPEAKING',
        };
      case 'ERROR':
        return {
          dotClass: 'bg-[#FF3B30] shadow-[0_0_12px_#FF3B30]',
          text: 'DISCONNECTED',
        };
      case 'READY':
      default:
        return {
          dotClass: isConnected
            ? 'bg-[#34C759] shadow-[0_0_12px_#34C759]'
            : 'bg-white/40 shadow-[0_0_8px_rgba(255,255,255,0.2)]',
          text: isConnected ? 'LIVE READY' : 'STANDBY READY',
        };
    }
  };

  const sysStatus = getSystemStatus();

  // Compute status badge styling for connection health
  const getHealthPillStyle = () => {
    if (health.overall === 'error') {
      return {
        bg: 'bg-rose-500/10 hover:bg-rose-500/20 border-rose-500/40 text-rose-300',
        dot: 'bg-rose-500 shadow-[0_0_10px_#f43f5e] animate-pulse',
        icon: <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />,
      };
    }
    if (health.overall === 'warning') {
      return {
        bg: 'bg-amber-500/10 hover:bg-amber-500/20 border-amber-500/40 text-amber-300',
        dot: 'bg-amber-400 shadow-[0_0_10px_#fbbf24]',
        icon: <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />,
      };
    }
    if (health.overall === 'checking') {
      return {
        bg: 'bg-cyan-500/10 hover:bg-cyan-500/20 border-cyan-500/30 text-cyan-300',
        dot: 'bg-cyan-400 shadow-[0_0_10px_#22d3ee] animate-pulse',
        icon: <Activity className="w-3.5 h-3.5 text-cyan-400 animate-spin" />,
      };
    }
    return {
      bg: 'bg-emerald-500/10 hover:bg-emerald-500/15 border-emerald-500/30 text-emerald-300',
      dot: 'bg-emerald-400 shadow-[0_0_10px_#34d399]',
      icon: <Activity className="w-3.5 h-3.5 text-emerald-400" />,
    };
  };

  const healthStyle = getHealthPillStyle();

  return (
    <header className="relative z-30 w-full px-4 sm:px-6 lg:px-8 py-2.5 border-b border-white/[0.06] bg-black/30 backdrop-blur-xl">
      <div role="region" aria-label="Assistant toolbar" tabIndex={0} className="flex w-full min-w-0 items-center gap-4 overflow-x-auto whitespace-nowrap pb-2 [&>div]:shrink-0">
      {/* Left Section: Live Status, Health Pill, Active Title, & Quick New Chat */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        {/* Quick New Chat Action */}
        <button
          id="btn-header-new-chat"
          onClick={onNewChat}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#FF4E00]/20 to-[#8E2DE2]/20 hover:from-[#FF4E00]/30 hover:to-[#8E2DE2]/30 border border-white/15 text-xs text-white font-medium transition-all shadow-sm active:scale-95 flex-shrink-0"
          title="Start Fresh Conversation Session"
        >
          <Plus className="w-3.5 h-3.5 text-[#FF4E00]" />
          <span className="font-medium hidden xs:inline">New Chat</span>
        </button>

        {/* System Live Pill */}
        <div className="flex items-center gap-2 px-2.5 py-1 rounded-full bg-white/[0.03] border border-white/[0.08] flex-shrink-0">
          <div className={`w-2 h-2 rounded-full ${sysStatus.dotClass} transition-all duration-300`} />
          <span className="text-[10px] sm:text-[11px] font-semibold tracking-wider uppercase text-white/80 font-mono whitespace-nowrap">
            {sysStatus.text}
          </span>
          {emotion && emotion !== 'NEUTRAL' && (
            <span className="hidden lg:inline text-[9px] font-mono tracking-wider uppercase px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30">
              {emotion}
            </span>
          )}
        </div>

        {/* Actionable Connection Status & Diagnostics Pill */}
        <div ref={healthRef} className="relative flex items-center gap-1.5 flex-shrink-0">
          <button
            id="btn-header-health-status"
            onClick={() => setShowDiagnostics((p) => !p)}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10px] sm:text-[11px] font-mono font-medium transition-all shadow-sm active:scale-95 ${healthStyle.bg}`}
            title="System Health & Connection Status (Click to inspect or test microphone, audio output, and latency)"
          >
            <div className={`w-1.5 h-1.5 rounded-full ${healthStyle.dot}`} />
            <span className="truncate max-w-[130px] sm:max-w-[190px]">
              {health.overall === 'healthy'
                ? `All Systems OK • ${health.network.latencyMs ? `${health.network.latencyMs}ms` : 'Ready'}`
                : health.summary}
            </span>
            <ChevronDown className={`w-3 h-3 transition-transform ${showDiagnostics ? 'rotate-180' : ''}`} />
          </button>

          {/* Direct 1-Click Action Button when Action is Required */}
          {health.actionRequired && health.primaryAction && (
            <button
              id="btn-header-health-quick-action"
              onClick={(e) => {
                e.stopPropagation();
                if (health.primaryAction?.type === 'resume_audio') {
                  systemHealthManager.testAudioOutput();
                } else if (health.primaryAction?.type === 'request_mic') {
                  systemHealthManager.requestMicrophonePermission();
                } else if (health.primaryAction?.type === 'retry_network') {
                  systemHealthManager.verifyNetworkLatency();
                }
              }}
              className="hidden md:flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-[10px] font-semibold text-amber-200 transition-all active:scale-95 shadow-sm"
              title={`Quick Action: ${health.primaryAction.label}`}
            >
              <span>{health.primaryAction.label}</span>
            </button>
          )}


        </div>

        {/* Active Conversation Title */}
        {activeConversationTitle && (
          <span className="hidden 2xl:inline text-xs text-white/60 font-medium truncate max-w-[200px] border-l border-white/10 pl-3">
            {activeConversationTitle}
          </span>
        )}
      </div>

      {/* Center Metrics for Desktop */}
      <div className="hidden xl:flex items-center gap-3.5 text-[10px] font-mono uppercase tracking-wider text-white/50">
        <span className="flex items-center gap-1 text-white/60 bg-white/[0.04] px-2 py-0.5 rounded border border-white/[0.08]">
          <kbd className="font-semibold text-white/80">Ctrl</kbd>+<kbd className="font-semibold text-white/80">Space</kbd>
          <span className="text-white/40 ml-0.5">Toggle Mic</span>
        </span>
        <span className="flex items-center gap-1 bg-white/[0.03] px-2 py-0.5 rounded border border-white/[0.06]">
          <Activity className="w-3 h-3 text-cyan-400" />
          <span>Ping: {health.network.latencyMs ? `${health.network.latencyMs}ms` : '--'}</span>
        </span>
        <span className="flex items-center gap-1 bg-white/[0.03] px-2 py-0.5 rounded border border-white/[0.06]">
          <Mic className={`w-3 h-3 ${health.microphone.status === 'healthy' ? 'text-emerald-400' : 'text-amber-400'}`} />
          <span>{health.microphone.permission === 'granted' ? 'Mic OK' : health.microphone.status}</span>
        </span>
        <span className="flex items-center gap-1 bg-white/[0.03] px-2 py-0.5 rounded border border-white/[0.06]">
          <Volume2 className={`w-3 h-3 ${health.audioOutput.status === 'healthy' ? 'text-emerald-400' : 'text-amber-400'}`} />
          <span>{health.audioOutput.contextState === 'running' ? 'Audio OK' : 'Suspended'}</span>
        </span>
        <span>Voice: {voiceName}</span>
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-2 sm:gap-2.5 flex-shrink-0">
        {/* Global Emergency Stop Button */}
        <button
          id="btn-emergency-stop"
          onClick={onEmergencyStop}
          className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-red-500/15 hover:bg-red-500/25 active:scale-95 border border-red-500/40 text-xs font-semibold text-red-300 hover:text-red-100 transition-all shadow-[0_0_12px_rgba(239,68,68,0.2)] group"
          title="Emergency Stop: Immediately halts all active TTS speech playback, tool executions, and screen capture streams"
        >
          <AlertOctagon className="w-3.5 h-3.5 text-red-400 group-hover:scale-110 transition-transform" />
          <span className="hidden sm:inline font-medium">Emergency Stop</span>
        </button>

        {/* Image Studio Launcher */}
        {onOpenImageStudio && (
          <button
            id="btn-header-image-studio"
            onClick={onOpenImageStudio}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 text-xs font-medium text-cyan-300 hover:text-cyan-200 transition-all shadow-sm active:scale-95"
            title="Create & Edit Visuals with Gemini Vision"
          >
            <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
            <span className="hidden sm:inline">Image Studio</span>
          </button>
        )}

        {/* Browser & Tabs Hub Button */}
        {onOpenBrowserAgent && (
          <button
            id="btn-header-browser-agent"
            onClick={onOpenBrowserAgent}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-500/30 text-xs font-medium text-indigo-300 hover:text-indigo-200 transition-all shadow-sm active:scale-95"
            title="Tab Manager Plus & Built-in AI Browser Agent"
          >
            <Globe className="w-3.5 h-3.5 text-indigo-400" />
            <span className="hidden sm:inline">Browser Tabs</span>
          </button>
        )}

        {/* AI Email & Calendar Suite Button */}
        {onOpenEmailHub && (
          <button
            id="btn-header-email-hub"
            onClick={onOpenEmailHub}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-xs font-medium text-red-300 hover:text-red-200 transition-all shadow-sm active:scale-95 group"
            title="AI Email & Calendar Suite (Personal & University)"
          >
            <Mail className="w-3.5 h-3.5 text-red-400 group-hover:scale-110 transition-transform" />
            <span className="hidden sm:inline">Email & Calendar</span>
          </button>
        )}

        {/* Plugins Hub Side Panel Launcher */}
        {onOpenPlugins && (
          <button
            id="btn-header-plugins"
            onClick={onOpenPlugins}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-xs font-medium text-emerald-300 hover:text-emerald-200 transition-all shadow-sm active:scale-95 group"
            title="Assistant Plugins Hub (Spotify, LinkedIn & 20+ Integrations)"
          >
            <Blocks className="w-3.5 h-3.5 text-emerald-400 group-hover:scale-110 transition-transform" />
            <span className="hidden sm:inline">Plugins</span>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_#34d399] animate-pulse" />
          </button>
        )}

        {/* Windows Control Panel Toggle */}
        <button
          id="btn-toggle-windows-panel"
          onClick={onToggleControls}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-xs font-medium text-white/80 hover:text-white transition-all shadow-sm active:scale-95"
          title="Windows Control Deck"
        >
          <Sliders className="w-3.5 h-3.5 text-white/70" />
          <span className="hidden sm:inline">Windows Hub</span>
        </button>

        {/* Transcript Sessions Cards Hub (Replaces separate history) */}
        <button
          id="btn-toggle-conversation-drawer"
          onClick={onToggleChat}
          className="relative flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-xs font-medium text-white hover:text-white transition-all shadow-sm active:scale-95"
          title="Open Saved Transcripts & Session Cards Hub"
        >
          <MessageSquare className="w-3.5 h-3.5 text-cyan-300" />
          <span>Transcript Cards</span>
          {unreadCount > 0 && (
            <span className="px-1.5 py-0.2 rounded-full bg-[#FF4E00] text-[9px] font-mono text-white font-semibold">
              {unreadCount}
            </span>
          )}
        </button>

        {/* Quick Full Dark vs Colourful Theme Switcher */}
        {onToggleAppTheme && (
          <button
            id="btn-toggle-aura-theme"
            onClick={onToggleAppTheme}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all active:scale-95 ${
              appTheme === 'dark_aura'
                ? 'bg-black text-white/90 border-white/20 shadow-[0_0_15px_rgba(255,255,255,0.12)] ring-1 ring-white/10'
                : 'bg-white/[0.04] hover:bg-white/[0.08] text-white/70 hover:text-white border-white/10'
            }`}
            title="Switch Theme: Full Obsidian Black or Colourful"
          >
            <span
              className={`w-2 h-2 rounded-full ${
                appTheme === 'dark_aura'
                  ? 'bg-white shadow-[0_0_6px_#fff] animate-pulse'
                  : 'bg-[#FF4E00] shadow-[0_0_6px_#FF4E00]'
              }`}
            />
            <span className="hidden sm:inline">
              {appTheme === 'dark_aura' ? 'Full Dark Black' : 'Colourful'}
            </span>
          </button>
        )}

        {/* Galaxy Shades & Themes Selector Dropdown */}
        {onSelectVisualizerTheme && (
          <div ref={galaxyMenuRef} className="relative">
            <button
              id="btn-galaxy-theme-selector"
              onClick={() => setShowGalaxyMenu((p) => !p)}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-xs font-medium text-white/80 hover:text-white transition-all active:scale-95 shadow-sm"
              title="Select Galaxy Theme Shades"
            >
              <Palette className="w-3.5 h-3.5 text-purple-400" />
              <span className="hidden md:inline">Galaxy Shade</span>
              <ChevronDown className={`w-3 h-3 text-white/40 transition-transform ${showGalaxyMenu ? 'rotate-180' : ''}`} />
            </button>

          </div>
        )}

        {/* Settings Modal Toggle */}
        <button
          id="btn-open-settings"
          onClick={onOpenSettings}
          className="p-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-white/70 hover:text-white transition-all active:scale-95"
          title="Assistant Settings"
        >
          <Settings className="w-3.5 h-3.5" />
        </button>
      </div>
      </div>
      <div ref={healthPopoverRef} className="absolute left-4 top-full">
          {/* Detailed Diagnostics Popover */}
          {showDiagnostics && (
            <SystemHealthPopover
              health={health}
              onClose={() => setShowDiagnostics(false)}
            />
          )}
      </div>
      <div ref={galaxyPopoverRef} className="absolute right-4 top-full">
            {showGalaxyMenu && (
              <div className="absolute right-0 top-full mt-2 w-64 p-2 rounded-2xl bg-[#08080a]/95 backdrop-blur-2xl border border-white/15 shadow-2xl z-50 animate-in fade-in zoom-in-95 duration-150">
                <div className="px-2.5 py-1.5 border-b border-white/10 mb-1 flex items-center justify-between">
                  <span className="text-[11px] font-bold text-white/80 uppercase tracking-wider">Galaxy Themes</span>
                  <span className="text-[9px] font-mono text-white/40">8 Shades</span>
                </div>
                <div className="max-h-64 overflow-y-auto space-y-1 pr-1 custom-scrollbar">
                  {[
                    { id: 'obsidian_noir', name: 'Full Black Galaxy', desc: 'Monochrome obsidian & chrome', dot: '#FFFFFF' },
                    { id: 'dark_aura', name: 'Dark Ultron Crimson', desc: 'Black galaxy & cyber red glow', dot: '#FF1E27' },
                    { id: 'cosmic_sapphire', name: 'Cosmic Sapphire', desc: 'Midnight blue & electric cyan', dot: '#00B4D8' },
                    { id: 'aurora', name: 'Sunset Aurora', desc: 'Sunset orange & electric violet', dot: '#FF4E00' },
                    { id: 'cyberpunk', name: 'Cyberpunk Neon', desc: 'Electric cyan & acid magenta', dot: '#00F0FF' },
                    { id: 'emerald', name: 'Emerald Matrix', desc: 'Matrix mint & deep jade cyan', dot: '#10B981' },
                    { id: 'solar', name: 'Solar Flare', desc: 'Warm amber & solar flame', dot: '#F59E0B' },
                    { id: 'amethyst', name: 'Amethyst Void', desc: 'Royal violet & cobalt electric', dot: '#A855F7' },
                  ].map((t) => {
                    const isSelected = visualizerTheme === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          onSelectVisualizerTheme(t.id as VisualizerTheme);
                          setShowGalaxyMenu(false);
                        }}
                        className={`w-full text-left px-2.5 py-2 rounded-xl text-xs flex items-center gap-2.5 transition-all ${
                          isSelected
                            ? 'bg-white/15 text-white border border-white/20 font-semibold shadow-sm'
                            : 'text-white/60 hover:text-white hover:bg-white/[0.06]'
                        }`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0 shadow-sm"
                          style={{ backgroundColor: t.dot }}
                        />
                        <div className="flex-1 min-w-0">
                          <div className="truncate text-xs">{t.name}</div>
                          <div className="text-[10px] text-white/40 truncate">{t.desc}</div>
                        </div>
                        {isSelected && (
                          <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 shadow-[0_0_6px_#22d3ee]" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
      </div>
    </header>
  );
};
