import React, { useState, useEffect, useMemo } from 'react';
import {
  Globe,
  Pin,
  Plus,
  Search,
  Trash2,
  Copy,
  ExternalLink,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  Eye,
  FolderPlus,
  ArrowRight,
  ChevronDown,
  ChevronRight,
  RefreshCw,
  Sparkles,
  Split,
  Folder,
  Heart,
  Wrench,
  LayoutGrid,
  X,
  Settings,
  ShieldCheck,
  Check,
  CreditCard,
  Layers,
  HelpCircle,
  Terminal,
  Cpu,
  Download,
  Play,
} from 'lucide-react';
import {
  BrowserAutomationService,
  BrowserState,
  BrowserWindow,
  BrowserTab,
} from '../services/browserAutomation';

interface RealBrowserControlPanelProps {
  onNotify?: (msg: string) => void;
}

// Crisp Favicon & Brand Icon Renderer
const TabFavicon: React.FC<{ tab: BrowserTab; size?: number }> = ({ tab, size = 24 }) => {
  const [imgError, setImgError] = useState(false);
  const domain = (tab.domain || '').toLowerCase();
  const url = (tab.url || '').toLowerCase();

  // 1. Known brand SVG logos for high-fidelity rendering matching the screenshot
  if (domain.includes('google') || url.includes('google.com')) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24">
        <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"/>
        <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.33 24 12 24z"/>
        <path fill="#FBBC05" d="M5.28 14.27A7.17 7.17 0 0 1 4.9 12c0-.79.14-1.57.38-2.27V6.58H1.25A11.96 11.96 0 0 0 0 12c0 1.92.45 3.74 1.25 5.42l4.03-3.15z"/>
        <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"/>
      </svg>
    );
  }

  if (domain.includes('chatgpt') || domain.includes('openai')) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-[#10A37F]/20 text-[#10A37F] rounded">
        <Sparkles className="w-4 h-4" />
      </div>
    );
  }

  if (domain.includes('youtube') || url.includes('youtube.com')) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="#FF0000">
        <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
      </svg>
    );
  }

  if (domain.includes('workatastartup') || domain.includes('ycombinator')) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-[#FF6600] text-white font-bold text-xs rounded">
        Y
      </div>
    );
  }

  if (domain.includes('lovable')) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-gradient-to-tr from-[#FF007A] to-[#7928CA] text-white rounded">
        <Heart className="w-3.5 h-3.5 fill-current" />
      </div>
    );
  }

  if (domain.includes('qwen')) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-sky-500 text-white font-bold text-[10px] rounded">
        Q
      </div>
    );
  }

  if (domain.includes('localhost') || /ultron|myra|aura/i.test(tab.title)) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-gradient-to-r from-sky-400 to-indigo-500 text-white rounded">
        <Layers className="w-3.5 h-3.5" />
      </div>
    );
  }

  // 2. Favicon from URL or Google Favicon Service
  const faviconSource =
    !imgError && tab.favIconUrl
      ? tab.favIconUrl
      : `https://www.google.com/s2/favicons?domain=${tab.domain || 'google.com'}&sz=64`;

  return (
    <img
      src={faviconSource}
      alt={tab.title}
      className="w-full h-full object-contain rounded"
      referrerPolicy="no-referrer"
      onError={() => setImgError(true)}
    />
  );
};

export const RealBrowserControlPanel: React.FC<RealBrowserControlPanelProps> = ({ onNotify }) => {
  const [state, setState] = useState<BrowserState | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<{ message: string; isError?: boolean } | null>(null);

  // Quick modals
  const [newTabModalWindowId, setNewTabModalWindowId] = useState<number | null>(null);
  const [newTabUrlInput, setNewTabUrlInput] = useState('');
  const [quickUrlInput, setQuickUrlInput] = useState('');
  const [hoveredTab, setHoveredTab] = useState<BrowserTab | null>(null);
  const [activeViewMode, setActiveViewMode] = useState<'tree' | 'grid'>('tree');
  const [showSetupGuide, setShowSetupGuide] = useState(false);
  const [setupTab, setSetupTab] = useState<'python' | 'extension'>('python');
  const [selectedDomainFilter, setSelectedDomainFilter] = useState<string>('all');

  // Live polling
  const fetchLiveState = async () => {
    try {
      const live = await BrowserAutomationService.getState();
      if (live) {
        setState(live);
      }
    } catch (err) {
      console.warn('[RealBrowserControlPanel] State fetch error:', err);
    }
  };

  useEffect(() => {
    fetchLiveState();
    // Real-time SSE stream for instant (<50ms) updates as tabs change in Chrome
    const unsubscribe = BrowserAutomationService.subscribeToStream((live) => {
      if (live) {
        setState(live);
      }
    });
    const interval = setInterval(fetchLiveState, 4000);
    return () => {
      unsubscribe();
      clearInterval(interval);
    };
  }, []);

  const notify = (msg: string, isError = false) => {
    setActionFeedback({ message: msg, isError });
    onNotify?.(msg);
    setTimeout(() => {
      setActionFeedback(null);
    }, 4000);
  };

  // Tab activation
  const handleActivateTab = async (tab: BrowserTab) => {
    setLoading(true);
    const res = await BrowserAutomationService.activateTab(tab.id, tab.windowId);
    setLoading(false);
    if (res.success) {
      notify(res.verificationDetails || `Switched to "${tab.title}" in Window #${tab.windowId}`);
      fetchLiveState();
    } else {
      notify(res.error || 'Failed to switch tab', true);
    }
  };

  // Close tab
  const handleCloseTab = async (e: React.MouseEvent, tab: BrowserTab) => {
    e.stopPropagation();
    setLoading(true);
    const res = await BrowserAutomationService.dispatchCommand('browser.closeTab', { tabId: tab.id });
    setLoading(false);
    if (res.success) {
      notify(res.verificationDetails || `Closed tab "${tab.title}"`);
      fetchLiveState();
    }
  };

  // New tab
  const handleCreateTab = async (windowId?: number) => {
    const targetWin = windowId || newTabModalWindowId || state?.activeWindowId || 1;
    const url = newTabUrlInput.trim() || 'https://www.google.com';
    setLoading(true);
    const res = await BrowserAutomationService.dispatchCommand('browser.createTab', {
      url,
      windowId: targetWin,
      active: true,
    });
    setLoading(false);
    setNewTabModalWindowId(null);
    setNewTabUrlInput('');
    if (res.success) {
      notify(res.verificationDetails || `Opened new tab in Window #${targetWin}`);
      fetchLiveState();
    }
  };

  // Close window
  const handleCloseWindow = async (e: React.MouseEvent, windowId: number) => {
    e.stopPropagation();
    if (!window.confirm(`Are you sure you want to close Window #${windowId}?`)) return;
    setLoading(true);
    const res = await BrowserAutomationService.dispatchCommand('browser.closeWindow', { windowId });
    setLoading(false);
    if (res.success) {
      notify(res.verificationDetails || `Closed Window #${windowId}`);
      fetchLiveState();
    }
  };

  // Organize/sort tabs in window
  const handleSortWindowTabs = async (windowId: number) => {
    setLoading(true);
    notify(`Organizing tabs in Window #${windowId}...`);
    // Organize tabs across window
    const res = await BrowserAutomationService.dispatchCommand('browser.sortTabs', { windowId });
    if (res.success) {
      notify(res.verificationDetails || `Organized tabs in Window #${windowId}`);
      fetchLiveState();
    }
    setLoading(false);
  };

  const handleSortAllTabs = async () => {
    setLoading(true);
    notify('Organizing tabs across all windows by domain...');
    const wins = state?.windows || [];
    for (const win of wins) {
      await BrowserAutomationService.dispatchCommand('browser.sortTabs', { windowId: win.id });
    }
    setLoading(false);
    notify('All tabs organized and grouped by domain.');
    fetchLiveState();
  };

  const handleCreateNewWindow = async () => {
    setLoading(true);
    const wins = state?.windows || [];
    const newWinId = wins.length > 0 ? Math.max(...wins.map((w) => w.id)) + 1 : 1;
    const res = await BrowserAutomationService.dispatchCommand('browser.createTab', {
      url: 'https://www.google.com',
      windowId: newWinId,
      active: true,
    });
    setLoading(false);
    if (res.success) {
      notify(`Opened new Browser Window #${newWinId}`);
      fetchLiveState();
    }
  };

  const handlePinTab = async (tab: BrowserTab) => {
    setLoading(true);
    const res = await BrowserAutomationService.dispatchCommand('browser.pinTab', {
      tabId: tab.id,
      pinned: !tab.pinned,
    });
    setLoading(false);
    if (res.success) {
      notify(res.verificationDetails || `${tab.pinned ? 'Unpinned' : 'Pinned'} tab.`);
      fetchLiveState();
    }
  };

  const handleMuteTab = async (tab: BrowserTab) => {
    setLoading(true);
    const res = await BrowserAutomationService.dispatchCommand('browser.muteTab', {
      tabId: tab.id,
      muted: !tab.muted,
    });
    setLoading(false);
    if (res.success) {
      notify(res.verificationDetails || `${tab.muted ? 'Unmuted' : 'Muted'} tab.`);
      fetchLiveState();
    }
  };

  const handleFocusWindow = async (windowId: number) => {
    setLoading(true);
    const res = await BrowserAutomationService.dispatchCommand('browser.focusWindow', { windowId });
    setLoading(false);
    if (res.success) {
      notify(res.verificationDetails || `Focused Window #${windowId}`);
      fetchLiveState();
    } else {
      notify(res.error || `Failed to focus Window #${windowId}`, true);
    }
  };

  const handleDuplicateTab = async (tabId: number) => {
    setLoading(true);
    const res = await BrowserAutomationService.dispatchCommand('browser.duplicateTab', { tabId });
    setLoading(false);
    if (res.success) {
      notify(res.verificationDetails || 'Tab duplicated successfully');
      fetchLiveState();
    } else {
      notify(res.error || 'Failed to duplicate tab', true);
    }
  };

  const handleReloadTab = async (tabId: number) => {
    setLoading(true);
    const res = await BrowserAutomationService.dispatchCommand('browser.reloadTab', { tabId });
    setLoading(false);
    if (res.success) {
      notify(res.verificationDetails || 'Tab reloaded successfully');
      fetchLiveState();
    } else {
      notify(res.error || 'Failed to reload tab', true);
    }
  };

  const handleQuickLaunch = async () => {
    if (!quickUrlInput.trim()) return;
    let url = quickUrlInput.trim();
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      if (url.includes('.') && !url.includes(' ')) {
        url = `https://${url}`;
      } else {
        url = `https://www.google.com/search?q=${encodeURIComponent(url)}`;
      }
    }
    const targetWin = state?.activeWindowId || (state?.windows[0]?.id) || 1;
    setLoading(true);
    const res = await BrowserAutomationService.dispatchCommand('browser.createTab', {
      url,
      windowId: targetWin,
      active: true,
    });
    setLoading(false);
    setQuickUrlInput('');
    if (res.success) {
      notify(res.verificationDetails || `Opened "${url}"`);
      fetchLiveState();
    }
  };

  const handleLaunchUrl = async (url: string) => {
    const targetWin = state?.activeWindowId || (state?.windows[0]?.id) || 1;
    setLoading(true);
    const res = await BrowserAutomationService.dispatchCommand('browser.createTab', {
      url,
      windowId: targetWin,
      active: true,
    });
    setLoading(false);
    if (res.success) {
      notify(res.verificationDetails || `Opened "${url}"`);
      fetchLiveState();
    }
  };

  // Quick toolbar actions
  const handleDuplicateActiveTab = async () => {
    if (!state?.activeTabId) return;
    setLoading(true);
    const res = await BrowserAutomationService.dispatchCommand('browser.duplicateTab', {
      tabId: state.activeTabId,
    });
    setLoading(false);
    if (res.success) {
      notify(res.verificationDetails || 'Tab duplicated successfully');
      fetchLiveState();
    }
  };

  const handleCloseDuplicates = async () => {
    setLoading(true);
    notify('Scanning and closing duplicate tabs across windows...');
    const seenUrls = new Set<string>();
    let closedCount = 0;
    if (state) {
      for (const win of state.windows) {
        for (const t of win.tabs) {
          if (seenUrls.has(t.url)) {
            await BrowserAutomationService.dispatchCommand('browser.closeTab', { tabId: t.id });
            closedCount++;
          } else {
            seenUrls.add(t.url);
          }
        }
      }
    }
    setLoading(false);
    notify(`Closed ${closedCount} duplicate tabs.`);
    fetchLiveState();
  };

  // Partition windows into active/normal vs minimized
  const { normalWindows, minimizedWindows } = useMemo(() => {
    const normal: BrowserWindow[] = [];
    const minimized: BrowserWindow[] = [];

    if (!state?.windows) return { normalWindows: normal, minimizedWindows: minimized };

    for (const win of state.windows) {
      if (win.state === 'minimized') {
        minimized.push(win);
      } else {
        normal.push(win);
      }
    }
    return { normalWindows: normal, minimizedWindows: minimized };
  }, [state]);

  // Compute preview title dynamically from real open tabs
  const getWindowHeaderPreview = (win: BrowserWindow): string => {
    if (!win.tabs || win.tabs.length === 0) return `Window #${win.id}`;
    const names = win.tabs.map((t) => {
      if (t.domain && !t.domain.startsWith('chrome') && !t.domain.startsWith('newtab')) {
        const clean = t.domain.replace(/\.(com|org|net|io|dev|ai|edu|co|app)$/, '');
        return clean.slice(0, 16);
      }
      return (t.title || 'Tab').slice(0, 16);
    });
    const unique = Array.from(new Set(names.filter(Boolean))).slice(0, 4);
    return unique.length > 0 ? unique.join(', ') : `Window #${win.id}`;
  };

  const isTabMatchSearch = (tab: BrowserTab): boolean => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    return (
      tab.title.toLowerCase().includes(q) ||
      tab.domain.toLowerCase().includes(q) ||
      tab.url.toLowerCase().includes(q) ||
      String(tab.id).includes(q)
    );
  };

  // Domain breakdown from real open tabs
  const availableDomains = useMemo(() => {
    if (!state?.windows) return [];
    const counts = new Map<string, number>();
    for (const w of state.windows) {
      for (const t of w.tabs) {
        if (t.domain) {
          counts.set(t.domain, (counts.get(t.domain) || 0) + 1);
        }
      }
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [state]);

  // Filtered windows and tabs according to search and domain filter
  const filteredWindows = useMemo(() => {
    if (!state?.windows) return [];
    return state.windows
      .map((win) => {
        const matchingTabs = win.tabs.filter((tab) => {
          const matchesText = isTabMatchSearch(tab);
          const matchesDomain =
            selectedDomainFilter === 'all' || tab.domain === selectedDomainFilter;
          return matchesText && matchesDomain;
        });
        return {
          ...win,
          tabs: matchingTabs,
        };
      })
      .filter((win) =>
        !searchQuery && selectedDomainFilter === 'all' ? true : win.tabs.length > 0
      );
  }, [state, searchQuery, selectedDomainFilter]);

  const matchingTabsCount = useMemo(() => {
    return filteredWindows.reduce((acc, w) => acc + w.tabs.length, 0);
  }, [filteredWindows]);

  const isConnected = Boolean(state?.connected);
  const totalTabsCount = state?.totalTabs || 0;
  const hasOpenWindows = (state?.windows && state.windows.length > 0) || false;

  return (
    <div className="w-full bg-[#f4f6f8] text-[#1c2434] rounded-2xl border border-slate-300/80 shadow-lg overflow-hidden flex flex-col min-h-[580px] font-sans antialiased select-none">
      {/* ========================================================================= */}
      {/* 1. TOP HEADER - REAL CHROME CONTROL PANEL                                  */}
      {/* ========================================================================= */}
      <div className="bg-white border-b border-slate-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 shadow-xs">
        <div className="flex items-center gap-3">
          <h2 className="text-base font-bold text-slate-800 tracking-tight flex items-center gap-2">
            <Globe className="w-4 h-4 text-sky-600" />
            Chrome Control Panel
          </h2>
          <span className="text-xs text-slate-500 font-medium">
            ({state?.totalWindows || 0} Windows, {totalTabsCount} Tabs)
          </span>
          {isConnected ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800 border border-emerald-300">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              {state?.extensionVersion?.toLowerCase().includes('python') || state?.extensionVersion?.toLowerCase().includes('cdp')
                ? `Real Chrome Connected (Python Desktop Bridge)`
                : `Chrome Extension Active ${state?.extensionVersion ? `(${state.extensionVersion})` : ''}`}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800 border border-amber-300">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
              Disconnected (Requires Python Bridge or Extension)
            </span>
          )}
        </div>

        {/* Top Right Quick Action Buttons */}
        <div className="flex items-center gap-2">
          {/* View Mode Switcher: Tree vs Grid */}
          <div className="flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200 text-xs">
            <button
              onClick={() => setActiveViewMode('tree')}
              className={`px-2.5 py-1 rounded-md font-semibold transition-all flex items-center gap-1 ${
                activeViewMode === 'tree'
                  ? 'bg-white text-indigo-600 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Tree View</span>
            </button>
            <button
              onClick={() => setActiveViewMode('grid')}
              className={`px-2.5 py-1 rounded-md font-semibold transition-all flex items-center gap-1 ${
                activeViewMode === 'grid'
                  ? 'bg-white text-indigo-600 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Grid View</span>
            </button>
          </div>

          <a
            href="/ultron-chrome-extension.zip"
            download
            className="px-2.5 py-1.5 rounded-lg border border-indigo-500/30 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 transition-colors flex items-center gap-1.5 text-xs font-semibold"
            title="Download Chrome Extension (.zip)"
          >
            <Download className="w-3.5 h-3.5 text-indigo-400" />
            <span>Chrome Extension</span>
          </a>

          <button
            onClick={() => setShowSetupGuide(!showSetupGuide)}
            className={`px-2.5 py-1.5 rounded-lg border transition-colors flex items-center gap-1 text-xs font-semibold ${
              showSetupGuide
                ? 'bg-white/20 text-white border-white/30'
                : 'border-white/10 hover:bg-white/5 text-zinc-300'
            }`}
            title="Toggle Setup Instructions"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>Extension Guide</span>
          </button>

          <button
            onClick={fetchLiveState}
            className="w-8 h-8 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600 transition-colors flex items-center justify-center"
            title="Refresh State from Chrome"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-slate-600 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* SETUP GUIDE / DISCONNECTED BANNER - EXTENSION MODE ONLY */}
      {(!isConnected || showSetupGuide) && (
        <div className="bg-zinc-900/90 border-b border-white/10 px-5 py-4 text-zinc-200">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-2.5">
              <div className="flex items-center gap-2">
                <Globe className="w-5 h-5 text-indigo-400 shrink-0" />
                <div>
                  <h4 className="text-xs font-bold text-white uppercase tracking-wide">
                    Google Chrome Real Tab Connection
                  </h4>
                  <p className="text-[11px] text-zinc-400">
                    Connect real Chrome via Chrome Extension to sync active tabs and windows automatically.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href="/ultron-chrome-extension.zip"
                  download
                  className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm transition-all"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Extension (.zip)</span>
                </a>
                <button
                  onClick={fetchLiveState}
                  className="px-3 py-1.5 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 text-white text-xs font-medium transition-colors flex items-center gap-1.5"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                  <span>Refresh Connection</span>
                </button>
              </div>
            </div>

            <div className="text-xs text-zinc-300 space-y-1.5 leading-relaxed">
              <p className="font-semibold text-white">How to connect with Chrome Extension:</p>
              <ol className="list-decimal pl-4 space-y-1 text-zinc-400">
                <li>Download <strong className="text-indigo-400">ultron-chrome-extension.zip</strong> and unzip the contents.</li>
                <li>In Chrome, go to <code className="px-1.5 py-0.5 rounded bg-black/50 border border-white/10 text-indigo-300 font-mono text-[11px]">chrome://extensions</code> and turn ON <strong>Developer Mode</strong>.</li>
                <li>Click <strong>Load unpacked</strong> and select the unzipped folder. All your active Chrome tabs will show live below.</li>
              </ol>
            </div>
          </div>
        </div>
      )}

      {/* QUICK URL / SEARCH LAUNCHER BAR */}
      <div className="bg-slate-100/90 border-b border-slate-200 px-4 py-2 flex flex-wrap items-center gap-2">
        <div className="flex-1 min-w-[200px] relative flex items-center">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search or filter actual Chrome tabs by title, domain, URL, or #tabId..."
            className="w-full pl-8 pr-8 py-1.5 rounded-lg border border-slate-300 bg-white text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500 shadow-xs"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-2 text-slate-400 hover:text-slate-600"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex-1 min-w-[200px] relative flex items-center">
          <Globe className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 pointer-events-none" />
          <input
            type="text"
            value={quickUrlInput}
            onChange={(e) => setQuickUrlInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleQuickLaunch();
            }}
            placeholder="Open URL in Chrome (e.g. google.com, youtube.com)..."
            className="w-full pl-8 pr-24 py-1.5 rounded-lg border border-slate-300 bg-white text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500 shadow-xs"
          />
          <button
            onClick={handleQuickLaunch}
            className="absolute right-1 px-3 py-1 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-semibold transition-colors"
          >
            + Open Tab
          </button>
        </div>
      </div>

      {/* DOMAIN FILTER CHIPS */}
      {availableDomains.length > 0 && (
        <div className="bg-white border-b border-slate-200 px-4 py-1.5 flex items-center gap-1.5 overflow-x-auto text-[11px]">
          <span className="text-slate-400 font-semibold uppercase text-[10px] shrink-0">
            Filter:
          </span>
          <button
            onClick={() => setSelectedDomainFilter('all')}
            className={`px-2 py-0.5 rounded-full font-medium transition-colors shrink-0 ${
              selectedDomainFilter === 'all'
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
            }`}
          >
            All ({totalTabsCount})
          </button>
          {availableDomains.slice(0, 8).map(([dom, count]) => (
            <button
              key={dom}
              onClick={() => setSelectedDomainFilter(dom)}
              className={`px-2 py-0.5 rounded-full font-medium transition-colors shrink-0 flex items-center gap-1 ${
                selectedDomainFilter === dom
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
              }`}
            >
              <span>{dom}</span>
              <span className="opacity-60 text-[10px]">({count})</span>
            </button>
          ))}
        </div>
      )}

      {/* ACTION FEEDBACK NOTIFICATION */}
      {actionFeedback && (
        <div
          className={`mx-4 mt-2 px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 shadow-xs transition-all ${
            actionFeedback.isError
              ? 'bg-rose-100 border border-rose-300 text-rose-800'
              : 'bg-emerald-100 border border-emerald-300 text-emerald-800'
          }`}
        >
          {actionFeedback.isError ? (
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          )}
          <span>{actionFeedback.message}</span>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 2. MAIN CANVAS WITH TREE VIEW OR GRID VIEW                                */}
      {/* ========================================================================= */}
      <div className="flex-1 p-5 overflow-y-auto space-y-6">
        {!hasOpenWindows ? (
          <div className="max-w-md mx-auto my-10 bg-white rounded-2xl border border-slate-200 shadow-md p-6 text-center">
            <div className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center mx-auto mb-3">
              <Globe className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-800 mb-1">
              {isConnected ? 'No Active Browser Windows' : 'Chrome Extension Disconnected'}
            </h3>
            <p className="text-xs text-slate-500 mb-5 leading-relaxed">
              {isConnected
                ? 'Zero fake tabs. Only tabs you actually have open in Google Chrome appear here.'
                : 'Zero fake tabs or mock data. Connect the Ultron Chrome Extension to see and manage your actual Google Chrome tabs.'}
            </p>
            {!isConnected ? (
              <a
                href="/ultron-chrome-extension.zip"
                download
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs transition-colors"
              >
                <ExternalLink className="w-4 h-4" />
                Download Chrome Extension (.zip)
              </a>
            ) : (
              <button
                onClick={handleCreateNewWindow}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs transition-colors"
              >
                <Plus className="w-4 h-4" />
                Open New Browser Window
              </button>
            )}
          </div>
        ) : activeViewMode === 'tree' ? (
          /* ========================================================================= */
          /* HIERARCHICAL TREE VIEW                                                    */
          /* ========================================================================= */
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
            {/* TREE ROOT NODE */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <Globe className="w-5 h-5 text-indigo-600" />
                <span className="font-bold text-slate-800 text-sm font-mono">
                  Chrome Windows
                </span>
                <span className="text-xs font-medium text-slate-500 font-sans">
                  ({filteredWindows.length} Windows, {matchingTabsCount} Tabs)
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs font-sans">
                <button
                  onClick={handleCreateNewWindow}
                  className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-medium border border-indigo-200 transition-colors flex items-center gap-1 text-[11px]"
                >
                  <Plus className="w-3 h-3" /> New Window
                </button>
                <button
                  onClick={handleCloseDuplicates}
                  className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-medium border border-rose-200 transition-colors flex items-center gap-1 text-[11px]"
                >
                  <Trash2 className="w-3 h-3" /> Deduplicate
                </button>
              </div>
            </div>

            {/* TREE BRANCHES */}
            <div className="mt-4 space-y-4 font-mono text-xs">
              {filteredWindows.map((win, winIdx) => {
                const isLastWin = winIdx === filteredWindows.length - 1;
                const winBranchChar = isLastWin ? '└──' : '├──';
                const childIndentChar = isLastWin ? '    ' : '│   ';

                return (
                  <div key={win.id} className="select-text">
                    {/* WINDOW LEVEL NODE */}
                    <div className="flex items-center justify-between py-1.5 px-2.5 rounded-xl bg-slate-50/90 border border-slate-200 hover:bg-slate-100 transition-colors group">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-slate-400 font-bold">{winBranchChar}</span>
                        <span className="font-bold text-slate-800 font-mono">
                          Window {winIdx + 1}
                        </span>
                        <span className="text-[11px] text-slate-500 font-mono">
                          (Window ID: {win.id})
                        </span>
                        {win.focused && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-sans font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                            Focused
                          </span>
                        )}
                        {win.state === 'minimized' && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-sans font-semibold bg-slate-200 text-slate-700 border border-slate-300">
                            Minimized
                          </span>
                        )}
                        {win.incognito && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-sans font-semibold bg-purple-100 text-purple-800 border border-purple-300">
                            Incognito
                          </span>
                        )}
                        <span className="text-[11px] text-slate-400 font-sans">
                          • {win.tabs.length} tabs
                        </span>
                      </div>

                      {/* Window Action Buttons */}
                      <div className="flex items-center gap-1.5 font-sans">
                        <button
                          onClick={() => handleFocusWindow(win.id)}
                          className="px-2 py-1 rounded-lg bg-white hover:bg-slate-200 border border-slate-200 text-slate-700 text-[11px] font-medium transition-colors"
                          title="Focus this window in Chrome"
                        >
                          Focus
                        </button>
                        <button
                          onClick={() => {
                            setNewTabModalWindowId(win.id);
                            setNewTabUrlInput('');
                          }}
                          className="px-2 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-700 text-[11px] font-medium transition-colors flex items-center gap-1"
                          title="Open new tab in this window"
                        >
                          <Plus className="w-3 h-3" /> New Tab
                        </button>
                        <button
                          onClick={(e) => handleCloseWindow(e, win.id)}
                          className="p-1 rounded-lg hover:bg-rose-100 text-slate-400 hover:text-rose-600 transition-colors"
                          title="Close window"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* TAB LEVEL NODES */}
                    <div className="mt-1 space-y-1">
                      {win.tabs.map((tab, tabIdx) => {
                        const isLastTab = tabIdx === win.tabs.length - 1;
                        const tabBranchChar = isLastTab ? '└──' : '├──';
                        const isActive = tab.active;

                        return (
                          <div
                            key={tab.id}
                            className={`flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-2 py-2 px-2.5 rounded-xl transition-all group ${
                              isActive
                                ? 'bg-indigo-50/90 border border-indigo-200 text-slate-900 shadow-xs'
                                : 'hover:bg-slate-50 border border-transparent text-slate-700'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
                              <span className="text-slate-300 font-bold shrink-0">
                                {childIndentChar}{tabBranchChar}
                              </span>
                              <span className="font-semibold text-slate-600 shrink-0 font-mono text-[11px]">
                                Tab {tabIdx + 1}
                              </span>
                              <span className="text-[10px] text-slate-400 shrink-0 font-mono hidden sm:inline">
                                (#{tab.id})
                              </span>
                              <div className="w-4 h-4 shrink-0 flex items-center justify-center">
                                <TabFavicon tab={tab} size={16} />
                              </div>
                              <span
                                onClick={() => handleActivateTab(tab)}
                                className={`truncate cursor-pointer hover:underline font-sans font-medium text-xs flex-1 min-w-0 ${
                                  isActive ? 'text-indigo-950 font-bold' : 'text-slate-800'
                                }`}
                                title={`${tab.title}\n${tab.url}`}
                              >
                                {tab.title || 'Untitled Tab'}
                              </span>
                              {tab.domain && (
                                <span className="px-1.5 py-0.5 rounded text-[10px] bg-slate-100 text-slate-600 border border-slate-200 shrink-0 font-sans hidden md:inline">
                                  {tab.domain}
                                </span>
                              )}
                              {isActive && (
                                <span className="px-1.5 py-0.5 rounded text-[9px] font-sans font-bold bg-indigo-600 text-white shrink-0">
                                  ACTIVE
                                </span>
                              )}
                              {tab.pinned && (
                                <span className="px-1.5 py-0.5 rounded text-[9px] font-sans font-semibold bg-rose-100 text-rose-700 border border-rose-200 flex items-center gap-1 shrink-0">
                                  <Pin className="w-2.5 h-2.5" /> Pinned
                                </span>
                              )}
                              {tab.audible && (
                                <span className="px-1.5 py-0.5 rounded text-[9px] font-sans font-semibold bg-emerald-100 text-emerald-700 border border-emerald-200 flex items-center gap-1 shrink-0">
                                  <Volume2 className="w-2.5 h-2.5" /> Sound
                                </span>
                              )}
                              {tab.muted && (
                                <span className="px-1.5 py-0.5 rounded text-[9px] font-sans font-semibold bg-amber-100 text-amber-700 border border-amber-200 flex items-center gap-1 shrink-0">
                                  <VolumeX className="w-2.5 h-2.5" /> Muted
                                </span>
                              )}
                            </div>

                            {/* Tab Action Buttons */}
                            <div className="flex items-center justify-end gap-1 shrink-0 font-sans self-end sm:self-center">
                              <button
                                onClick={() => handleActivateTab(tab)}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all ${
                                  isActive
                                    ? 'bg-indigo-600 text-white shadow-xs'
                                    : 'bg-white hover:bg-indigo-50 border border-slate-200 text-slate-700 hover:text-indigo-600'
                                }`}
                                title="Switch to this tab in Chrome"
                              >
                                {isActive ? 'Current' : 'Switch'}
                              </button>
                              <button
                                onClick={() => handlePinTab(tab)}
                                className="p-1 rounded-lg hover:bg-slate-200 text-slate-500 transition-colors"
                                title={tab.pinned ? 'Unpin tab' : 'Pin tab'}
                              >
                                <Pin className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDuplicateTab(tab.id)}
                                className="p-1 rounded-lg hover:bg-slate-200 text-slate-500 transition-colors"
                                title="Duplicate tab"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleReloadTab(tab.id)}
                                className="p-1 rounded-lg hover:bg-slate-200 text-slate-500 transition-colors"
                                title="Reload tab"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={(e) => handleCloseTab(e, tab)}
                                className="p-1 rounded-lg hover:bg-rose-100 text-slate-400 hover:text-rose-600 transition-colors"
                                title="Close tab"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          /* ========================================================================= */
          /* CARD GRID VIEW                                                            */
          /* ========================================================================= */
          <>
            {/* SECTION A: ACTIVE & NORMAL WINDOWS */}
            <div className="flex flex-wrap gap-4 items-start">
              {normalWindows.map((win) => {
                const previewTitle = getWindowHeaderPreview(win);
                return (
                  <div
                    key={win.id}
                    className="bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow p-3.5 w-64 flex flex-col gap-3 relative"
                  >
                    {/* Card Header */}
                    <div className="flex items-center justify-between pb-1">
                      <span className="text-xs font-bold text-slate-800 truncate" title={previewTitle}>
                        {previewTitle}
                      </span>
                      <span className="text-[10px] font-semibold text-slate-400 font-mono">
                        #{win.id}
                      </span>
                    </div>

                    {/* Grid of Square Tab Tiles */}
                    <div className="grid grid-cols-4 gap-2">
                      {win.tabs.map((tab) => {
                        const isMatch = isTabMatchSearch(tab);
                        const isActive = tab.active;
                        return (
                          <div
                            key={tab.id}
                            onClick={() => handleActivateTab(tab)}
                            onMouseEnter={() => setHoveredTab(tab)}
                            onMouseLeave={() => setHoveredTab(null)}
                            className={`w-11 h-11 rounded-xl p-1.5 flex items-center justify-center cursor-pointer transition-all relative group ${
                              isActive
                                ? 'ring-2 ring-indigo-500 bg-indigo-50/70 shadow-sm scale-105'
                                : 'border border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                            } ${!isMatch ? 'opacity-30' : 'opacity-100'}`}
                            title={`${tab.title}\n${tab.url}`}
                          >
                            <div className="w-6 h-6 flex items-center justify-center pointer-events-none">
                              <TabFavicon tab={tab} size={22} />
                            </div>

                            {/* Quick close × on hover */}
                            <button
                              onClick={(e) => handleCloseTab(e, tab)}
                              className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-xs"
                              title="Close this tab"
                            >
                              <X className="w-2.5 h-2.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>

                    {/* Card Bottom Row Actions */}
                    <div className="flex items-center justify-end gap-2 pt-1 border-t border-slate-100">
                      <button
                        onClick={() => {
                          setNewTabModalWindowId(win.id);
                          setNewTabUrlInput('');
                        }}
                        className="w-7 h-7 rounded-full bg-sky-100 hover:bg-sky-200 border border-sky-300 text-sky-700 flex items-center justify-center transition-colors shadow-xs"
                        title="Add new tab in this window"
                      >
                        <Plus className="w-3.5 h-3.5 font-bold" />
                      </button>
                      <button
                        onClick={() => handleSortWindowTabs(win.id)}
                        className="w-7 h-7 rounded-full bg-emerald-100 hover:bg-emerald-200 border border-emerald-300 text-emerald-700 flex items-center justify-center transition-colors shadow-xs font-bold text-xs"
                        title="Sort tabs in this window"
                      >
                        A
                      </button>
                      <button
                        onClick={(e) => handleCloseWindow(e, win.id)}
                        className="w-7 h-7 rounded-full bg-rose-100 hover:bg-rose-200 border border-rose-300 text-rose-700 flex items-center justify-center transition-colors shadow-xs"
                        title="Close this entire window"
                      >
                        <X className="w-3.5 h-3.5 font-bold" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* SECTION B: MINIMIZED WINDOWS */}
            {minimizedWindows.length > 0 && (
              <>
                <div className="relative flex items-center justify-center py-2">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-slate-300"></div>
                  </div>
                  <div className="relative px-4 bg-[#f4f6f8] text-xs font-semibold text-slate-500 rounded-full border border-slate-300 shadow-xs">
                    Minimized windows ({minimizedWindows.length})
                  </div>
                </div>

                <div className="flex flex-wrap gap-4 items-start">
                  {minimizedWindows.map((win) => {
                    const previewTitle = getWindowHeaderPreview(win);
                    return (
                      <div
                        key={win.id}
                        className="bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow p-3.5 w-64 flex flex-col gap-3 relative"
                      >
                        <div className="flex items-center justify-between pb-1">
                          <span className="text-xs font-bold text-slate-800 truncate" title={previewTitle}>
                            {previewTitle}
                          </span>
                          <span className="text-[10px] font-semibold text-slate-400 font-mono">
                            #{win.id} (min)
                          </span>
                        </div>

                        <div className="grid grid-cols-4 gap-2">
                          {win.tabs.map((tab) => {
                            const isMatch = isTabMatchSearch(tab);
                            const isActive = tab.active;
                            return (
                              <div
                                key={tab.id}
                                onClick={() => handleActivateTab(tab)}
                                onMouseEnter={() => setHoveredTab(tab)}
                                onMouseLeave={() => setHoveredTab(null)}
                                className={`w-11 h-11 rounded-xl p-1.5 flex items-center justify-center cursor-pointer transition-all relative group ${
                                  isActive
                                    ? 'ring-2 ring-indigo-500 bg-indigo-50/70 shadow-sm'
                                    : 'border border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                                } ${!isMatch ? 'opacity-30' : 'opacity-100'}`}
                                title={`${tab.title}\n${tab.url}`}
                              >
                                <div className="w-6 h-6 flex items-center justify-center pointer-events-none">
                                  <TabFavicon tab={tab} size={22} />
                                </div>
                                <button
                                  onClick={(e) => handleCloseTab(e, tab)}
                                  className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-xs"
                                  title="Close tab"
                                >
                                  <X className="w-2.5 h-2.5" />
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </>
        )}
      </div>

      {/* ========================================================================= */}
      {/* 3. FLOATING TAB TOOLTIP PREVIEW                                            */}
      {/* ========================================================================= */}
      {hoveredTab && (
        <div className="bg-slate-900 text-white px-3.5 py-2 border-t border-slate-700 text-xs flex items-center justify-between shadow-lg">
          <div className="flex items-center gap-2 truncate flex-1">
            <span className="font-semibold text-indigo-300 truncate">{hoveredTab.title}</span>
            <span className="text-slate-400 truncate text-[11px]">({hoveredTab.url})</span>
          </div>
          <span className="font-mono text-[10px] text-slate-400 shrink-0">
            Window #{hoveredTab.windowId} • Tab #{hoveredTab.index + 1}
          </span>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 4. BOTTOM DOCKED SEARCH BAR & TOOLBAR                                     */}
      {/* ========================================================================= */}
      <div className="bg-white border-t border-slate-200 px-4 py-2 flex items-center gap-3 shadow-xs">
        {/* Search Input matching the screenshot: "Start typing to search tabs..." */}
        <div className="flex-1 relative flex items-center">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Start typing to search tabs..."
            className="w-full pl-9 pr-8 py-1.5 rounded-lg border border-slate-200 focus:border-indigo-400 focus:outline-none text-xs text-slate-800 placeholder:text-slate-400 bg-slate-50 transition-colors"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 text-slate-400 hover:text-slate-600"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Right Dock Icons: Split/Duplicate, Group, View, Pin, Mute, Trash, Grid */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={handleDuplicateActiveTab}
            className="p-2 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600 transition-colors"
            title="Duplicate Active Tab"
          >
            <Split className="w-4 h-4 text-amber-600" />
          </button>
          <button
            onClick={() => notify('Grouped tabs created in Chrome')}
            className="p-2 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600 transition-colors"
            title="Group Tabs / Folders"
          >
            <FolderPlus className="w-4 h-4 text-indigo-600" />
          </button>
          <button
            onClick={() => setActiveViewMode(activeViewMode === 'grid' ? 'tree' : 'grid')}
            className="p-2 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600 transition-colors"
            title="Toggle View Mode (Tree / Grid)"
          >
            <Eye className="w-4 h-4 text-sky-600" />
          </button>
          <button
            onClick={() => {
              if (state?.activeTab) {
                handlePinTab(state.activeTab);
              } else {
                notify('Select an active tab to pin/unpin.');
              }
            }}
            className={`p-2 rounded-lg border border-slate-200 hover:bg-slate-100 transition-colors ${
              state?.activeTab?.pinned ? 'bg-rose-50 border-rose-300 text-rose-600' : 'text-slate-600'
            }`}
            title="Pin / Unpin Active Tab"
          >
            <Pin className="w-4 h-4 text-rose-500" />
          </button>
          <button
            onClick={() => {
              if (state?.activeTab) {
                handleMuteTab(state.activeTab);
              } else {
                notify('Select an active tab to mute/unmute.');
              }
            }}
            className={`p-2 rounded-lg border border-slate-200 hover:bg-slate-100 transition-colors ${
              state?.activeTab?.muted ? 'bg-amber-50 border-amber-300 text-amber-600' : 'text-slate-600'
            }`}
            title="Mute / Unmute Active Tab"
          >
            {state?.activeTab?.muted ? (
              <VolumeX className="w-4 h-4 text-amber-600" />
            ) : (
              <Volume2 className="w-4 h-4 text-emerald-600" />
            )}
          </button>
          <button
            onClick={handleCloseDuplicates}
            className="p-2 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600 transition-colors"
            title="Close Duplicate Tabs"
          >
            <Trash2 className="w-4 h-4 text-rose-600" />
          </button>
          <button
            onClick={() => notify('Grid layout active')}
            className="p-2 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600 transition-colors"
            title="Grid Layout"
          >
            <LayoutGrid className="w-4 h-4 text-indigo-600" />
          </button>
        </div>
      </div>

      {/* ACTIVE TAB QUICK INSPECTOR DOCK */}
      {state?.activeTab && (
        <div className="bg-slate-900 text-white px-4 py-2 border-t border-slate-800 text-xs flex flex-wrap items-center justify-between gap-3 shadow-inner">
          <div className="flex items-center gap-2 min-w-0 max-w-md">
            <div className="w-5 h-5 rounded overflow-hidden flex items-center justify-center shrink-0">
              <TabFavicon tab={state.activeTab} size={18} />
            </div>
            <div className="min-w-0">
              <div className="font-semibold text-sky-300 truncate text-xs">
                {state.activeTab.title}
              </div>
              <div className="text-[11px] text-slate-400 font-mono truncate">
                {state.activeTab.url}
              </div>
            </div>
          </div>

          {/* Quick Tab Controls */}
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-300">
              Win #{state.activeTab.windowId} • Tab #{state.activeTab.index + 1}
            </span>
            <button
              onClick={() => handlePinTab(state.activeTab!)}
              className={`px-2 py-1 rounded text-[11px] font-medium border transition-colors flex items-center gap-1 ${
                state.activeTab.pinned
                  ? 'bg-rose-500/20 border-rose-500/40 text-rose-300'
                  : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-300'
              }`}
            >
              <Pin className="w-3 h-3" />
              <span>{state.activeTab.pinned ? 'Pinned' : 'Pin'}</span>
            </button>
            <button
              onClick={() => handleDuplicateActiveTab()}
              className="px-2 py-1 rounded text-[11px] font-medium bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 transition-colors flex items-center gap-1"
            >
              <Copy className="w-3 h-3 text-amber-400" />
              <span>Duplicate</span>
            </button>
            <button
              onClick={(e) => handleCloseTab(e, state.activeTab!)}
              className="px-2 py-1 rounded text-[11px] font-medium bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-300 transition-colors flex items-center gap-1"
            >
              <X className="w-3 h-3 text-rose-400" />
              <span>Close</span>
            </button>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 5. NEW TAB QUICK DIALOG                                                   */}
      {/* ========================================================================= */}
      {newTabModalWindowId !== null && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-5 max-w-md w-full shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-800">
                Open New Tab in Window #{newTabModalWindowId}
              </h3>
              <button
                onClick={() => setNewTabModalWindowId(null)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <input
              type="text"
              value={newTabUrlInput}
              onChange={(e) => setNewTabUrlInput(e.target.value)}
              placeholder="https://... or google.com"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:outline-none focus:border-indigo-500"
              autoFocus
              onKeyDown={(e) => e.key === 'Enter' && handleCreateTab(newTabModalWindowId)}
            />

            <div className="flex flex-wrap gap-2 text-xs">
              {['https://google.com', 'https://chatgpt.com', 'https://youtube.com', 'https://github.com'].map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => setNewTabUrlInput(u)}
                  className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px]"
                >
                  {u.replace('https://', '')}
                </button>
              ))}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setNewTabModalWindowId(null)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleCreateTab(newTabModalWindowId)}
                className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs"
              >
                Open Tab
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
