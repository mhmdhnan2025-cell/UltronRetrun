import React, { useState, useMemo, useEffect } from 'react';
import { Monitor, AppWindow, X, RefreshCw, Check, Search, AlertCircle } from 'lucide-react';
import { DesktopMediaSource } from '../types';

interface DesktopSourcePickerModalProps {
  isOpen: boolean;
  sources: DesktopMediaSource[];
  isLoading?: boolean;
  errorMessage?: string | null;
  onSelectSource: (source: DesktopMediaSource) => void;
  onClose: () => void;
  onRefresh?: () => void;
}

export const DesktopSourcePickerModal: React.FC<DesktopSourcePickerModalProps> = ({
  isOpen,
  sources,
  isLoading = false,
  errorMessage = null,
  onSelectSource,
  onClose,
  onRefresh,
}) => {
  const [activeTab, setActiveTab] = useState<'screens' | 'windows'>('screens');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Partition sources into screens and windows
  const screens = useMemo(() => sources.filter((s) => s.isScreen || s.id.startsWith('screen:')), [sources]);
  const windows = useMemo(() => sources.filter((s) => !s.isScreen && !s.id.startsWith('screen:')), [sources]);

  // If there are no screens, default to windows tab
  useEffect(() => {
    if (screens.length === 0 && windows.length > 0) {
      setActiveTab('windows');
    }
  }, [screens.length, windows.length]);

  // Select first item by default when list loads or tab changes
  useEffect(() => {
    const currentList = activeTab === 'screens' ? screens : windows;
    if (currentList.length > 0 && (!selectedId || !currentList.some((s) => s.id === selectedId))) {
      setSelectedId(currentList[0].id);
    }
  }, [activeTab, screens, windows]);

  // Filter based on search query
  const displayedSources = useMemo(() => {
    const list = activeTab === 'screens' ? screens : windows;
    if (!searchQuery.trim()) return list;
    const q = searchQuery.toLowerCase();
    return list.filter((s) => s.name.toLowerCase().includes(q));
  }, [activeTab, screens, windows, searchQuery]);

  // Keyboard shortcut support (Escape to close, Enter to submit)
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'Enter' && selectedId) {
        const found = sources.find((s) => s.id === selectedId);
        if (found) {
          onSelectSource(found);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, selectedId, sources, onSelectSource, onClose]);

  if (!isOpen) return null;

  const handleConfirm = () => {
    const found = sources.find((s) => s.id === selectedId);
    if (found) {
      onSelectSource(found);
    }
  };

  return (
    <div
      id="desktop-source-picker-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-md animate-fadeIn"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        id="desktop-source-picker-modal"
        className="relative w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl bg-[#12111A] border border-white/10 shadow-2xl shadow-purple-950/40 overflow-hidden text-white"
        role="dialog"
        aria-modal="true"
        aria-labelledby="picker-modal-title"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-white/[0.02]">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-gradient-to-tr from-emerald-500/20 to-cyan-500/20 text-emerald-400 border border-emerald-500/30">
              <Monitor className="w-5 h-5" />
            </div>
            <div>
              <h2 id="picker-modal-title" className="text-base sm:text-lg font-semibold text-white tracking-wide">
                Select Screen or Window
              </h2>
              <p className="text-xs text-white/50">
                Choose a display or application window to share with Ultron's Vision
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onRefresh && (
              <button
                id="btn-refresh-sources"
                onClick={onRefresh}
                disabled={isLoading}
                title="Refresh available sources"
                className="p-2 rounded-xl text-white/60 hover:text-white hover:bg-white/10 transition-colors disabled:opacity-40"
              >
                <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
              </button>
            )}
            <button
              id="btn-close-source-picker"
              onClick={onClose}
              className="p-2 rounded-xl text-white/60 hover:text-white hover:bg-white/10 transition-colors"
              title="Cancel (Esc)"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tab Selector and Filter Bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 px-6 py-3 border-b border-white/5 bg-black/20">
          <div className="flex items-center gap-1.5 p-1 rounded-xl bg-white/5 border border-white/5 w-fit">
            <button
              id="tab-source-screens"
              onClick={() => setActiveTab('screens')}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all ${
                activeTab === 'screens'
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-sm'
                  : 'text-white/60 hover:text-white hover:bg-white/5'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" />
              <span>Entire Screens</span>
              <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-white/10 font-mono">
                {screens.length}
              </span>
            </button>

            <button
              id="tab-source-windows"
              onClick={() => setActiveTab('windows')}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all ${
                activeTab === 'windows'
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-sm'
                  : 'text-white/60 hover:text-white hover:bg-white/5'
              }`}
            >
              <AppWindow className="w-3.5 h-3.5" />
              <span>Application Windows</span>
              <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-white/10 font-mono">
                {windows.length}
              </span>
            </button>
          </div>

          {/* Search box */}
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-white/40" />
            <input
              id="input-filter-sources"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Search ${activeTab === 'screens' ? 'screens' : 'windows'}...`}
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-white/5 border border-white/10 rounded-xl text-white placeholder-white/40 focus:outline-none focus:border-emerald-500/50"
            />
          </div>
        </div>

        {/* Error message banner */}
        {errorMessage && (
          <div className="mx-6 mt-3 px-3 py-2 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center gap-2 text-rose-300 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Main Content Area: Grid of Sources */}
        <div className="flex-1 overflow-y-auto p-6 min-h-[260px] max-h-[50vh]">
          {isLoading ? (
            <div className="h-48 flex flex-col items-center justify-center gap-3 text-white/50 text-xs">
              <RefreshCw className="w-6 h-6 animate-spin text-emerald-400" />
              <span>Detecting display sources...</span>
            </div>
          ) : displayedSources.length === 0 ? (
            <div className="h-48 flex flex-col items-center justify-center gap-2 text-white/40 text-xs">
              <AppWindow className="w-8 h-8 opacity-40" />
              <span>No {activeTab} match your criteria.</span>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {displayedSources.map((source) => {
                const isSelected = source.id === selectedId;
                return (
                  <div
                    key={source.id}
                    id={`source-item-${source.id.replace(/[^a-zA-Z0-9_-]/g, '_')}`}
                    onClick={() => setSelectedId(source.id)}
                    onDoubleClick={() => onSelectSource(source)}
                    className={`group relative flex flex-col rounded-xl overflow-hidden cursor-pointer transition-all border text-left ${
                      isSelected
                        ? 'bg-emerald-500/10 border-emerald-500 ring-2 ring-emerald-500/30 shadow-lg shadow-emerald-950/50'
                        : 'bg-white/[0.03] hover:bg-white/[0.07] border-white/10 hover:border-white/20'
                    }`}
                  >
                    {/* Thumbnail container */}
                    <div className="relative aspect-video w-full bg-black/40 flex items-center justify-center overflow-hidden border-b border-white/5">
                      {source.thumbnail ? (
                        <img
                          src={source.thumbnail}
                          alt={source.name}
                          className="w-full h-full object-contain transition-transform group-hover:scale-[1.02]"
                          loading="lazy"
                        />
                      ) : (
                        <div className="flex flex-col items-center gap-1 text-white/30 text-xs">
                          {source.isScreen ? <Monitor className="w-8 h-8" /> : <AppWindow className="w-8 h-8" />}
                          <span>No preview</span>
                        </div>
                      )}

                      {/* Selected checkmark badge */}
                      {isSelected && (
                        <div className="absolute top-2 right-2 p-1 rounded-full bg-emerald-500 text-black shadow-md">
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                        </div>
                      )}
                    </div>

                    {/* Source label footer */}
                    <div className="p-3 flex items-center gap-2.5">
                      {source.appIcon ? (
                        <img
                          src={source.appIcon}
                          alt=""
                          className="w-5 h-5 object-contain shrink-0 rounded"
                        />
                      ) : (
                        <div className="w-5 h-5 rounded flex items-center justify-center bg-white/10 text-white/60 shrink-0">
                          {source.isScreen ? <Monitor className="w-3 h-3" /> : <AppWindow className="w-3 h-3" />}
                        </div>
                      )}

                      <div className="min-w-0 flex-1">
                        <p
                          className="text-xs font-medium text-white/90 truncate group-hover:text-white"
                          title={source.name}
                        >
                          {source.name}
                        </p>
                        <p className="text-[10px] text-white/40">
                          {source.isScreen ? 'Full Monitor' : 'Application Window'}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer controls */}
        <div className="flex items-center justify-between px-6 py-3.5 border-t border-white/10 bg-white/[0.02]">
          <div className="text-[11px] text-white/50 hidden sm:block">
            {selectedId ? 'Double-click or press Enter to share immediately' : 'Select a source above to continue'}
          </div>

          <div className="flex items-center gap-2.5 ml-auto">
            <button
              id="btn-cancel-source-picker"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-medium text-white/70 hover:text-white hover:bg-white/10 transition-colors"
            >
              Cancel
            </button>

            <button
              id="btn-confirm-source-share"
              onClick={handleConfirm}
              disabled={!selectedId || isLoading}
              className={`flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-medium transition-all ${
                selectedId && !isLoading
                  ? 'bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-black font-semibold shadow-lg shadow-emerald-500/20 active:scale-[0.98]'
                  : 'bg-white/5 text-white/30 cursor-not-allowed'
              }`}
            >
              <Check className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Share Selected</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
