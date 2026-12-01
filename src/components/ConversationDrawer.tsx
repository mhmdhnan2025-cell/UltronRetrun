import React, { useState, useMemo, useEffect } from 'react';
import Markdown from 'react-markdown';
import {
  X,
  Sparkles,
  Terminal,
  CheckCircle2,
  AlertCircle,
  Trash2,
  MessageSquare,
  Plus,
  Search,
  ChevronRight,
  Clock,
  FileText,
  Activity,
  Layers,
  Hash,
  Filter,
  ArrowLeft,
  Copy,
  Check,
  RotateCcw,
  Volume2,
  CheckSquare,
  Download,
  FileCode,
  ChevronDown,
} from 'lucide-react';
import { ChatMessage, Conversation, ToolExecutionEvent } from '../types';
import { StorageService } from '../services/storageService';
import { ExportTranscriptModal } from './ExportTranscriptModal';
import {
  exportTranscriptAsText,
  exportTranscriptAsJson,
  exportMultipleTranscriptsAsJson,
} from '../utils/transcriptExport';
import { toastManager } from '../services/toastService';

interface ConversationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  conversations: Conversation[];
  activeConversationId: string;
  onSelectSession: (conversationId: string) => void;
  onNewSession: () => void;
  onDeleteSession: (conversationId: string) => void;
  onDeleteMultipleSessions?: (conversationIds: string[]) => void;
  onUpdateConversations?: (conversations: Conversation[]) => void;
  messages: ChatMessage[];
  interimTranscript?: string;
  activeToolEvents: ToolExecutionEvent[];
  onClearHistory: () => void;
  onPlayVoice?: (text: string) => void;
}

export const ConversationDrawer: React.FC<ConversationDrawerProps> = ({
  isOpen,
  onClose,
  conversations,
  activeConversationId,
  onSelectSession,
  onNewSession,
  onDeleteSession,
  onDeleteMultipleSessions,
  onUpdateConversations,
  messages,
  interimTranscript,
  activeToolEvents,
  onClearHistory,
  onPlayVoice,
}) => {
  const [activeTab, setActiveTab] = useState<'sessions' | 'telemetry'>('sessions');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);

  // Multi-select session cards state
  const [isSelectMode, setIsSelectMode] = useState(false);
  const [selectedCardIds, setSelectedCardIds] = useState<string[]>([]);
  const [showBulkDeleteConfirm, setShowBulkDeleteConfirm] = useState(false);

  // Selected session state for the drawer
  const [selectedSessionId, setSelectedSessionId] = useState<string>(activeConversationId);
  const [viewingSummarySessionId, setViewingSummarySessionId] = useState<string | null>(null);
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [summarizingId, setSummarizingId] = useState<string | null>(null);
  const [summarizeError, setSummarizeError] = useState<string | null>(null);
  const [copiedSummary, setCopiedSummary] = useState(false);

  // Transcript export state
  const [exportModalConv, setExportModalConv] = useState<Conversation | null>(null);
  const [exportDropdownId, setExportDropdownId] = useState<string | null>(null);

  // Clean up any selected cards that no longer exist
  useEffect(() => {
    if (selectedCardIds.length > 0) {
      const validIds = selectedCardIds.filter((id) =>
        conversations.some((c) => c.id === id)
      );
      if (validIds.length !== selectedCardIds.length) {
        setSelectedCardIds(validIds);
      }
    }
  }, [conversations, selectedCardIds]);

  // Turn off select mode automatically if no conversations remain
  useEffect(() => {
    if (conversations.length === 0 && isSelectMode) {
      setIsSelectMode(false);
      setSelectedCardIds([]);
      setShowBulkDeleteConfirm(false);
    }
  }, [conversations.length, isSelectMode]);

  // Keep selectedSessionId synced when activeConversationId changes if not manually set
  useEffect(() => {
    if (activeConversationId) {
      setSelectedSessionId((prev) => {
        if (!prev || !conversations.some((c) => c.id === prev)) {
          return activeConversationId;
        }
        return prev;
      });
    }
  }, [activeConversationId, conversations]);

  // Selected conversation object
  const selectedConv = useMemo(() => {
    return conversations.find((c) => c.id === selectedSessionId) ||
      conversations.find((c) => c.id === activeConversationId) ||
      conversations[0] ||
      null;
  }, [conversations, selectedSessionId, activeConversationId]);

  // Viewing summary conversation object
  const viewingSummarySession = useMemo(() => {
    if (!viewingSummarySessionId) return null;
    return conversations.find((c) => c.id === viewingSummarySessionId) || null;
  }, [conversations, viewingSummarySessionId]);

  // Active conversation object
  const activeConv = useMemo(() => {
    return conversations.find((c) => c.id === activeConversationId) || null;
  }, [conversations, activeConversationId]);

  // Retrieves messages for a conversation, prioritizing current active state if active
  const getSessionMessages = (convId: string): ChatMessage[] => {
    if (convId === activeConversationId && messages && messages.length > 0) {
      return messages;
    }
    return StorageService.getMessages(convId);
  };

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleGlobalClick = () => {
      if (exportDropdownId) setExportDropdownId(null);
    };
    window.addEventListener('click', handleGlobalClick);
    return () => window.removeEventListener('click', handleGlobalClick);
  }, [exportDropdownId]);

  // Quick export handler for a single session
  const handleQuickExport = (conv: Conversation, format: 'txt' | 'json', e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const msgs = getSessionMessages(conv.id);
    if (format === 'txt') {
      exportTranscriptAsText(conv, msgs);
      toastManager.success(`Exported transcript as text file (.txt)`, 'Transcript Archive');
    } else {
      exportTranscriptAsJson(conv, msgs);
      toastManager.success(`Exported full session archive as JSON (.json)`, 'Transcript Archive');
    }
    setExportDropdownId(null);
  };

  // Bulk export handler for selected sessions
  const handleBulkExportSelected = () => {
    if (selectedCardIds.length === 0) return;
    const selectedConvs = conversations.filter((c) => selectedCardIds.includes(c.id));
    exportMultipleTranscriptsAsJson(selectedConvs, getSessionMessages);
    toastManager.success(
      `Exported ${selectedConvs.length} conversation archives as JSON`,
      'Bulk Archival'
    );
  };

  // Format relative timestamp
  const formatTimestamp = (timestamp?: number) => {
    if (!timestamp) return 'Just now';
    const now = Date.now();
    const diffMs = now - timestamp;
    const diffSec = Math.floor(diffMs / 1000);
    const diffMin = Math.floor(diffSec / 60);
    const diffHours = Math.floor(diffMin / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffSec < 45) return 'Just now';
    if (diffMin < 60) return `${diffMin}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays}d ago`;

    const date = new Date(timestamp);
    return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  };

  // Helper for tag badge color styling
  const getTagStyle = (tagName: string, isSelected = false) => {
    switch (tagName) {
      case 'AI & Images':
        return isSelected
          ? 'bg-cyan-500 text-black border-cyan-400 font-semibold shadow-[0_0_12px_rgba(6,182,212,0.4)]'
          : 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30 hover:bg-cyan-500/25';
      case 'Coding & Dev':
        return isSelected
          ? 'bg-emerald-500 text-black border-emerald-400 font-semibold shadow-[0_0_12px_rgba(16,185,129,0.4)]'
          : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/25';
      case 'Voice & Audio':
        return isSelected
          ? 'bg-purple-500 text-white border-purple-400 font-semibold shadow-[0_0_12px_rgba(168,85,247,0.4)]'
          : 'bg-purple-500/15 text-purple-300 border-purple-500/30 hover:bg-purple-500/25';
      case 'Productivity & Notes':
        return isSelected
          ? 'bg-amber-500 text-black border-amber-400 font-semibold shadow-[0_0_12px_rgba(245,158,11,0.4)]'
          : 'bg-amber-500/15 text-amber-300 border-amber-500/30 hover:bg-amber-500/25';
      case 'System & OS':
        return isSelected
          ? 'bg-blue-500 text-white border-blue-400 font-semibold shadow-[0_0_12px_rgba(59,130,246,0.4)]'
          : 'bg-blue-500/15 text-blue-300 border-blue-500/30 hover:bg-blue-500/25';
      case 'Research & Facts':
        return isSelected
          ? 'bg-rose-500 text-white border-rose-400 font-semibold shadow-[0_0_12px_rgba(244,63,94,0.4)]'
          : 'bg-rose-500/15 text-rose-300 border-rose-500/30 hover:bg-rose-500/25';
      case 'Creative Writing':
        return isSelected
          ? 'bg-pink-500 text-white border-pink-400 font-semibold shadow-[0_0_12px_rgba(236,72,153,0.4)]'
          : 'bg-pink-500/15 text-pink-300 border-pink-500/30 hover:bg-pink-500/25';
      case 'Casual Chat':
        return isSelected
          ? 'bg-indigo-500 text-white border-indigo-400 font-semibold shadow-[0_0_12px_rgba(99,102,241,0.4)]'
          : 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30 hover:bg-indigo-500/25';
      default:
        return isSelected
          ? 'bg-white text-black border-white font-semibold'
          : 'bg-white/10 text-white/70 border-white/15 hover:bg-white/20';
    }
  };

  // Compute unique tags from current conversations with occurrence counts
  const availableTags = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const conv of conversations) {
      if (conv.tags && conv.tags.length > 0) {
        for (const t of conv.tags) {
          counts[t] = (counts[t] || 0) + 1;
        }
      }
    }
    return Object.entries(counts)
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count);
  }, [conversations]);

  // Filtered session cards with search details & tag selection
  const filteredSessionData = useMemo(() => {
    const trimmed = searchQuery.trim().toLowerCase();
    return conversations
      .map((conv) => {
        if (selectedTag) {
          const hasTag = conv.tags?.includes(selectedTag);
          if (!hasTag) {
            return { conv, messages: [], matches: false, matchExcerpt: null };
          }
        }

        const convMessages = StorageService.getMessages(conv.id);
        if (!trimmed) {
          return {
            conv,
            messages: convMessages,
            matches: true,
            matchExcerpt: null,
          };
        }

        const titleMatch = conv.title.toLowerCase().includes(trimmed);
        const tagMatch = conv.tags?.some((t) => t.toLowerCase().includes(trimmed));
        const matchedMsg = convMessages.find((m) => m.text.toLowerCase().includes(trimmed));

        if (titleMatch || tagMatch || matchedMsg) {
          return {
            conv,
            messages: convMessages,
            matches: true,
            matchExcerpt: matchedMsg ? { role: matchedMsg.role, text: matchedMsg.text } : null,
          };
        }

        return {
          conv,
          messages: convMessages,
          matches: false,
          matchExcerpt: null,
        };
      })
      .filter((item) => item.matches);
  }, [conversations, searchQuery, selectedTag]);

  // Multi-select helper computed values & handlers
  const allFilteredIds = useMemo(
    () => filteredSessionData.map((item) => item.conv.id),
    [filteredSessionData]
  );

  const areAllFilteredSelected = useMemo(() => {
    if (allFilteredIds.length === 0) return false;
    return allFilteredIds.every((id) => selectedCardIds.includes(id));
  }, [allFilteredIds, selectedCardIds]);

  const areSomeFilteredSelected = useMemo(() => {
    return allFilteredIds.some((id) => selectedCardIds.includes(id)) && !areAllFilteredSelected;
  }, [allFilteredIds, selectedCardIds, areAllFilteredSelected]);

  const handleToggleSelectMode = () => {
    setIsSelectMode((prev) => {
      const next = !prev;
      if (!next) {
        setSelectedCardIds([]);
        setShowBulkDeleteConfirm(false);
      }
      return next;
    });
  };

  const handleToggleCardSelection = (convId: string) => {
    setSelectedCardIds((prev) =>
      prev.includes(convId) ? prev.filter((id) => id !== convId) : [...prev, convId]
    );
  };

  const handleToggleSelectAll = () => {
    if (areAllFilteredSelected) {
      // Deselect all filtered items
      setSelectedCardIds((prev) => prev.filter((id) => !allFilteredIds.includes(id)));
    } else {
      // Select all filtered items (merge without duplicates)
      setSelectedCardIds((prev) => Array.from(new Set([...prev, ...allFilteredIds])));
    }
  };

  const handleExecuteBulkDelete = () => {
    if (selectedCardIds.length === 0) return;
    const idsToDelete = [...selectedCardIds];

    if (onDeleteMultipleSessions) {
      onDeleteMultipleSessions(idsToDelete);
    } else {
      idsToDelete.forEach((id) => onDeleteSession(id));
    }

    setSelectedCardIds([]);
    setShowBulkDeleteConfirm(false);
    setIsSelectMode(false);
  };

  // Trigger LLM Conversation Summarization
  const handleSummarizeSession = async (convId: string, forceRegenerate = false) => {
    const conv = conversations.find((c) => c.id === convId);
    if (!conv) return;

    setSelectedSessionId(convId);
    setViewingSummarySessionId(convId);
    setSummarizeError(null);

    // If summary already exists and not forcing regeneration, show existing
    if (conv.summary && !forceRegenerate) {
      return;
    }

    const convMessages = StorageService.getMessages(convId);
    setIsSummarizing(true);
    setSummarizingId(convId);

    try {
      const res = await fetch('/api/conversation/summarize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conversationId: convId,
          title: conv.title,
          messages: convMessages.map((m) => ({
            role: m.role,
            text: m.text,
            timestamp: m.timestamp,
          })),
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `Server responded with status ${res.status}`);
      }

      const data = await res.json();
      if (!data.summary) {
        throw new Error('No summary returned from the AI model.');
      }

      // Persist generated summary into StorageService
      StorageService.updateConversation(convId, {
        summary: data.summary,
        summaryUpdatedAt: Date.now(),
      });

      // Notify parent to refresh conversations state
      if (onUpdateConversations) {
        onUpdateConversations(StorageService.getConversations());
      }
    } catch (err: any) {
      console.error('Failed to summarize conversation:', err);
      setSummarizeError(err.message || 'Failed to generate summary with Gemini.');
    } finally {
      setIsSummarizing(false);
      setSummarizingId(null);
    }
  };

  // Copy summary to clipboard
  const handleCopySummary = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2000);
    } catch (err) {
      console.warn('Failed to copy summary:', err);
    }
  };

  return (
    <aside
      aria-label="Transcript History and Telemetry Drawer"
      className={`fixed inset-y-0 right-0 z-40 w-full sm:w-[540px] bg-[#09090b]/95 backdrop-blur-3xl border-l border-white/10 flex flex-col shadow-2xl transition-transform duration-300 ease-in-out ${
        isOpen ? 'translate-x-0' : 'translate-x-full pointer-events-none'
      }`}
    >
      {/* Drawer Header */}
      <div className="p-4 sm:p-5 border-b border-white/[0.08] flex items-center justify-between bg-white/[0.02]">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#FF4E00]/20 to-[#8E2DE2]/20 border border-white/10 flex items-center justify-center text-[#FF4E00]">
            <FileText className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-xs sm:text-sm font-semibold uppercase tracking-wider text-white flex items-center gap-1.5">
              <span>Transcript Sessions Hub</span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white/10 text-white/70">
                {conversations.length} {conversations.length === 1 ? 'card' : 'cards'}
              </span>
            </h2>
            <p className="text-[10px] text-white/40 font-mono">
              Auto-tagged sessions with AI-powered summarization
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Quick Export Active Session Button */}
          {activeConv && (
            <button
              id="btn-transcript-export-active"
              onClick={() => setExportModalConv(activeConv)}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-white/80 hover:text-white border border-white/10 text-xs font-medium transition-all shadow-sm active:scale-95 cursor-pointer"
              title="Export current active chat transcript as TXT or JSON"
            >
              <Download className="w-3.5 h-3.5 text-cyan-400" />
              <span className="hidden sm:inline">Export</span>
            </button>
          )}

          {/* New Session Button */}
          <button
            id="btn-transcript-new-session"
            onClick={() => {
              onNewSession();
              setViewingSummarySessionId(null);
              onClose();
            }}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-[#FF4E00]/20 to-[#8E2DE2]/20 hover:from-[#FF4E00]/30 hover:to-[#8E2DE2]/30 border border-white/15 text-xs text-white font-medium transition-all shadow-sm active:scale-95 cursor-pointer"
            title="Start a new recorded voice session"
          >
            <Plus className="w-3.5 h-3.5 text-[#FF4E00]" />
            <span className="hidden sm:inline">New Session</span>
          </button>

          {/* Close (X) Button */}
          <button
            id="btn-close-transcript-drawer"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-white/70 hover:text-white border border-white/10 transition-all shadow-sm active:scale-95 cursor-pointer"
            title="Close Transcript Drawer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center justify-between px-4 pt-3 pb-2 border-b border-white/[0.06] gap-2">
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              setActiveTab('sessions');
              setViewingSummarySessionId(null);
            }}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition-all cursor-pointer ${
              activeTab === 'sessions'
                ? 'bg-white/10 text-white shadow-sm border border-white/15'
                : 'text-white/50 hover:text-white hover:bg-white/5'
            }`}
          >
            <Layers className="w-3.5 h-3.5 text-[#FF4E00]" />
            <span>Session Cards ({conversations.length})</span>
          </button>

          <button
            onClick={() => {
              setActiveTab('telemetry');
              setViewingSummarySessionId(null);
            }}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition-all cursor-pointer ${
              activeTab === 'telemetry'
                ? 'bg-white/10 text-white shadow-sm border border-white/15'
                : 'text-white/50 hover:text-white hover:bg-white/5'
            }`}
          >
            <Activity className="w-3.5 h-3.5 text-[#34C759]" />
            <span>Live Telemetry & Logs</span>
          </button>
        </div>

        {/* 'Select' Toggle Button for Multi-Select Bulk Actions */}
        {activeTab === 'sessions' && !viewingSummarySession && conversations.length > 0 && (
          <button
            id="btn-toggle-select-sessions"
            onClick={handleToggleSelectMode}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium transition-all active:scale-95 cursor-pointer border ${
              isSelectMode
                ? 'bg-orange-500/20 text-orange-300 border-orange-500/40 shadow-[0_0_12px_rgba(255,78,0,0.2)]'
                : 'bg-white/[0.06] hover:bg-white/[0.12] text-white/80 hover:text-white border-white/10'
            }`}
            title={isSelectMode ? 'Cancel card selection' : 'Select multiple cards to delete'}
          >
            <CheckSquare className={`w-3.5 h-3.5 ${isSelectMode ? 'text-[#FF4E00]' : 'text-white/60'}`} />
            <span>{isSelectMode ? 'Cancel' : 'Select'}</span>
          </button>
        )}
      </div>

      {/* Main Drawer Body */}
      {activeTab === 'sessions' ? (
        viewingSummarySession ? (
          /* ============================================================
             DETAILED SESSION SUMMARY VIEW
             ============================================================ */
          <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
            {/* Summary Top Action Bar */}
            <div className="p-3 sm:p-4 border-b border-white/[0.08] bg-white/[0.02] flex items-center justify-between gap-2">
              <button
                id="btn-back-to-session-list"
                onClick={() => {
                  setViewingSummarySessionId(null);
                  setSummarizeError(null);
                }}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-white/80 hover:text-white text-xs font-medium border border-white/10 transition-all cursor-pointer active:scale-95"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Sessions</span>
              </button>

              <div className="flex items-center gap-1.5">
                {viewingSummarySession.summary && (
                  <>
                    {onPlayVoice && (
                      <button
                        id="btn-listen-summary"
                        onClick={() => onPlayVoice(viewingSummarySession.summary!)}
                        className="p-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-white/70 hover:text-white border border-white/10 transition-all active:scale-95 cursor-pointer"
                        title="Listen to summary spoken by Ultron"
                      >
                        <Volume2 className="w-3.5 h-3.5 text-purple-400" />
                      </button>
                    )}
                    <button
                      id="btn-copy-summary"
                      onClick={() => handleCopySummary(viewingSummarySession.summary!)}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-white/70 hover:text-white border border-white/10 text-xs transition-all active:scale-95 cursor-pointer"
                      title="Copy summary to clipboard"
                    >
                      {copiedSummary ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          <span className="text-emerald-300 font-mono text-[11px]">Copied!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span className="text-[11px]">Copy</span>
                        </>
                      )}
                    </button>
                  </>
                )}

                {/* Export Transcript Button from Summary View */}
                <button
                  id="btn-export-summary-transcript"
                  onClick={() => setExportModalConv(viewingSummarySession)}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-white/70 hover:text-white border border-white/10 text-xs transition-all active:scale-95 cursor-pointer"
                  title="Export transcript as text (.txt) or JSON (.json)"
                >
                  <Download className="w-3.5 h-3.5 text-cyan-400" />
                  <span className="text-[11px]">Export</span>
                </button>

                <button
                  id="btn-regenerate-summary"
                  onClick={() => handleSummarizeSession(viewingSummarySession.id, true)}
                  disabled={isSummarizing}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-[#FF4E00]/20 to-[#8E2DE2]/20 hover:from-[#FF4E00]/30 hover:to-[#8E2DE2]/30 border border-white/15 text-xs text-white font-medium transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
                  title="Regenerate bulleted summary with Gemini"
                >
                  <RotateCcw className={`w-3.5 h-3.5 text-[#FF4E00] ${isSummarizing ? 'animate-spin' : ''}`} />
                  <span>{viewingSummarySession.summary ? 'Regenerate' : 'Generate'}</span>
                </button>
              </div>
            </div>

            {/* Summary Content Body */}
            <div className="flex-1 p-4 sm:p-5 overflow-y-auto space-y-4 scrollbar-thin scrollbar-thumb-white/10">
              {/* Session Metadata Card */}
              <div className="p-3.5 rounded-2xl bg-black/40 border border-white/[0.08] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-orange-400 font-semibold flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-[#FF4E00]" />
                    <span>LLM Transcript Summary</span>
                  </span>
                  <span className="text-[10px] font-mono text-white/40">
                    {formatTimestamp(viewingSummarySession.summaryUpdatedAt || viewingSummarySession.updatedAt)}
                  </span>
                </div>
                <h3 className="text-sm font-semibold text-white">
                  {viewingSummarySession.title || 'Untitled Voice Session'}
                </h3>
                {/* Topic Tags */}
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {(viewingSummarySession.tags || ['Casual Chat']).map((tag) => (
                    <span
                      key={tag}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium border ${getTagStyle(
                        tag
                      )}`}
                    >
                      <Hash className="w-2 h-2 opacity-60" />
                      <span>{tag}</span>
                    </span>
                  ))}
                </div>
              </div>

              {/* Loading State */}
              {isSummarizing && (
                <div className="p-8 rounded-2xl bg-white/[0.03] border border-white/10 flex flex-col items-center justify-center text-center space-y-3">
                  <div className="relative">
                    <div className="w-10 h-10 rounded-full border-2 border-[#FF4E00] border-t-transparent animate-spin" />
                    <Sparkles className="w-4 h-4 text-[#8E2DE2] absolute inset-0 m-auto animate-pulse" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-white/90">Analyzing transcript with Gemini 3.8 Flash...</p>
                    <p className="text-[11px] text-white/40 font-mono mt-1">
                      Generating structured key takeaways, discussion topics & action items
                    </p>
                  </div>
                </div>
              )}

              {/* Error Notice */}
              {summarizeError && !isSummarizing && (
                <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/20 text-red-300 space-y-2">
                  <div className="flex items-center gap-2 font-semibold text-xs text-red-200">
                    <AlertCircle className="w-4 h-4 text-red-400" />
                    <span>Summarization Notice</span>
                  </div>
                  <p className="text-xs leading-relaxed text-red-200/80">{summarizeError}</p>
                  <button
                    onClick={() => handleSummarizeSession(viewingSummarySession.id, true)}
                    className="px-3 py-1.5 rounded-xl bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 text-xs font-medium text-white transition-all cursor-pointer"
                  >
                    Retry Generation
                  </button>
                </div>
              )}

              {/* Rendered Markdown Bulleted Summary */}
              {viewingSummarySession.summary && !isSummarizing && (
                <div className="p-4 sm:p-5 rounded-2xl bg-white/[0.03] border border-white/[0.08] shadow-inner space-y-3">
                  <div className="text-[10px] font-mono text-white/40 uppercase tracking-wider flex items-center gap-1.5 pb-1 border-b border-white/[0.06]">
                    <CheckCircle2 className="w-3 h-3 text-[#34C759]" />
                    <span>Bulleted Overview & Key Takeaways</span>
                  </div>

                  <div className="prose prose-invert prose-xs sm:prose-sm max-w-none text-white/90 leading-relaxed font-sans">
                    <Markdown
                      components={{
                        h1: ({ children }) => <h1 className="text-base font-bold text-white mb-2">{children}</h1>,
                        h2: ({ children }) => <h2 className="text-sm font-semibold text-orange-400 mt-3 mb-1.5">{children}</h2>,
                        h3: ({ children }) => <h3 className="text-xs font-semibold text-white/90 mt-2 mb-1">{children}</h3>,
                        ul: ({ children }) => <ul className="space-y-2 my-2 list-none pl-0">{children}</ul>,
                        li: ({ children }) => (
                          <li className="flex items-start gap-2.5 text-xs text-white/90 leading-relaxed bg-white/[0.02] hover:bg-white/[0.04] p-2.5 rounded-xl border border-white/[0.04] transition-colors">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#FF4E00] mt-1.5 flex-shrink-0" />
                            <div className="flex-1">{children}</div>
                          </li>
                        ),
                        strong: ({ children }) => <strong className="text-white font-semibold">{children}</strong>,
                        p: ({ children }) => <p className="text-xs text-white/80 my-1.5 leading-relaxed">{children}</p>,
                      }}
                    >
                      {viewingSummarySession.summary}
                    </Markdown>
                  </div>
                </div>
              )}

              {/* Switch to Dialogue Button */}
              <div className="pt-2">
                <button
                  id="btn-summary-open-dialogue"
                  onClick={() => {
                    onSelectSession(viewingSummarySession.id);
                    onClose();
                  }}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-white transition-all cursor-pointer"
                >
                  <MessageSquare className="w-4 h-4 text-cyan-400" />
                  <span>
                    Open Full Interactive Dialogue ({StorageService.getMessages(viewingSummarySession.id).length} messages)
                  </span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* ============================================================
             SESSION CARDS LIST VIEW
             ============================================================ */
          <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
            {/* Search & Topic Tag Filters Section */}
            <div className="p-3 border-b border-white/[0.06] bg-white/[0.02] space-y-2.5">
              {/* Search Input */}
              <div className="relative flex items-center">
                <Search className="w-4 h-4 text-white/40 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="input-search-transcript-sessions"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape' && searchQuery) {
                      e.stopPropagation();
                      setSearchQuery('');
                    }
                  }}
                  placeholder="Search sessions by topic tag, title, or message..."
                  className="w-full bg-white/[0.05] border border-white/10 rounded-xl pl-9 pr-8 py-2 text-xs text-white placeholder-white/40 outline-none focus:border-[#FF4E00]/50 focus:bg-white/[0.08] focus:ring-1 focus:ring-[#FF4E00]/30 transition-all"
                />
                {searchQuery && (
                  <button
                    id="btn-clear-search-sessions"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-white/40 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                    title="Clear search (Esc)"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>

              {/* Auto-detected Topic Tag Pills Filter Bar */}
              {availableTags.length > 0 && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between px-0.5 text-[10px] font-mono text-white/40">
                    <span className="flex items-center gap-1">
                      <Filter className="w-3 h-3 text-[#FF4E00]" />
                      <span>Filter by Detected Topic:</span>
                    </span>
                    {selectedTag && (
                      <button
                        onClick={() => setSelectedTag(null)}
                        className="text-[#FF4E00] hover:underline cursor-pointer"
                      >
                        Clear tag
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                    {/* "All" Tag Button */}
                    <button
                      id="btn-filter-tag-all"
                      onClick={() => setSelectedTag(null)}
                      className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-all whitespace-nowrap flex-shrink-0 cursor-pointer ${
                        selectedTag === null
                          ? 'bg-white text-black border-white font-semibold shadow-sm'
                          : 'bg-white/[0.04] text-white/60 border-white/10 hover:text-white hover:bg-white/10'
                      }`}
                    >
                      <span>All</span>
                      <span className="text-[10px] opacity-70">({conversations.length})</span>
                    </button>

                    {/* Individual Topic Tags */}
                    {availableTags.map(({ tag, count }) => {
                      const isSelected = selectedTag === tag;
                      return (
                        <button
                          key={tag}
                          id={`btn-filter-tag-${tag.toLowerCase().replace(/[^a-z0-9]/g, '-')}`}
                          onClick={() => setSelectedTag(isSelected ? null : tag)}
                          className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] border transition-all whitespace-nowrap flex-shrink-0 cursor-pointer ${getTagStyle(
                            tag,
                            isSelected
                          )}`}
                        >
                          <Hash className="w-2.5 h-2.5 opacity-60" />
                          <span>{tag}</span>
                          <span className="text-[10px] font-mono opacity-80">({count})</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Filter Stats & Reset Info */}
              {(searchQuery.trim() || selectedTag) && (
                <div className="flex items-center justify-between px-1 pt-1 text-[11px] font-mono text-white/50 border-t border-white/[0.04]">
                  <span>
                    Showing <strong className="text-white font-semibold">{filteredSessionData.length}</strong> of{' '}
                    {conversations.length} sessions
                    {selectedTag && (
                      <span className="ml-1 text-white/70">
                        in <span className="text-[#FF4E00]">#{selectedTag}</span>
                      </span>
                    )}
                  </span>
                  <button
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedTag(null);
                    }}
                    className="text-[#FF4E00] hover:underline cursor-pointer"
                  >
                    Reset all filters
                  </button>
                </div>
              )}
            </div>

            {/* BULK SELECTION ACTION TOOLBAR OR SELECTED SESSION BANNER */}
            {isSelectMode ? (
              <div className="mx-3 sm:mx-4 mt-3 p-3.5 rounded-2xl bg-gradient-to-r from-[#FF4E00]/15 via-white/[0.04] to-black/50 border border-[#FF4E00]/30 shadow-xl space-y-3 animate-in fade-in duration-200">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    {/* Select All / Deselect All Button */}
                    <button
                      id="btn-select-all-cards"
                      onClick={handleToggleSelectAll}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-medium border border-white/15 transition-all cursor-pointer active:scale-95"
                      title={areAllFilteredSelected ? 'Deselect all visible cards' : 'Select all visible cards'}
                    >
                      <div
                        className={`w-4 h-4 rounded-md border flex items-center justify-center transition-colors ${
                          areAllFilteredSelected
                            ? 'bg-[#FF4E00] border-[#FF4E00] text-black'
                            : areSomeFilteredSelected
                            ? 'bg-orange-500/30 border-orange-400 text-orange-300'
                            : 'border-white/40 bg-white/5'
                        }`}
                      >
                        {areAllFilteredSelected && <Check className="w-3 h-3 stroke-[3]" />}
                        {!areAllFilteredSelected && areSomeFilteredSelected && (
                          <div className="w-2 h-0.5 bg-orange-400 rounded-full" />
                        )}
                      </div>
                      <span>{areAllFilteredSelected ? 'Deselect All' : 'Select All'}</span>
                    </button>

                    <span className="text-xs font-mono text-white/70">
                      <strong className="text-white font-semibold">{selectedCardIds.length}</strong> of{' '}
                      {filteredSessionData.length} selected
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {/* Bulk Export Button */}
                    <button
                      id="btn-bulk-export-cards"
                      onClick={handleBulkExportSelected}
                      disabled={selectedCardIds.length === 0}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all shadow-sm cursor-pointer active:scale-95 ${
                        selectedCardIds.length > 0
                          ? 'bg-cyan-500/25 hover:bg-cyan-500/40 text-cyan-200 hover:text-white border border-cyan-500/40 shadow-[0_0_12px_rgba(6,182,212,0.25)]'
                          : 'bg-white/[0.04] text-white/30 border border-white/5 cursor-not-allowed'
                      }`}
                      title={
                        selectedCardIds.length > 0
                          ? `Export ${selectedCardIds.length} selected session archives as JSON`
                          : 'Select cards to export'
                      }
                    >
                      <Download className="w-3.5 h-3.5 text-cyan-300" />
                      <span>Export ({selectedCardIds.length})</span>
                    </button>

                    {/* Bulk Delete Button */}
                    <button
                      id="btn-bulk-delete-cards"
                      onClick={() => {
                        if (selectedCardIds.length > 0) {
                          setShowBulkDeleteConfirm(true);
                        }
                      }}
                      disabled={selectedCardIds.length === 0}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all shadow-sm cursor-pointer active:scale-95 ${
                        selectedCardIds.length > 0
                          ? 'bg-red-500/25 hover:bg-red-500/40 text-red-200 hover:text-white border border-red-500/40 shadow-[0_0_12px_rgba(239,68,68,0.25)]'
                          : 'bg-white/[0.04] text-white/30 border border-white/5 cursor-not-allowed'
                      }`}
                      title={
                        selectedCardIds.length > 0
                          ? `Delete ${selectedCardIds.length} selected sessions`
                          : 'Select cards to delete'
                      }
                    >
                      <Trash2 className="w-3.5 h-3.5 text-red-400" />
                      <span>Delete ({selectedCardIds.length})</span>
                    </button>

                    {/* Exit select mode button */}
                    <button
                      id="btn-exit-select-mode"
                      onClick={() => {
                        setIsSelectMode(false);
                        setSelectedCardIds([]);
                        setShowBulkDeleteConfirm(false);
                      }}
                      className="p-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-white/60 hover:text-white border border-white/10 transition-all cursor-pointer"
                      title="Exit selection mode"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Inline Confirmation Prompt */}
                {showBulkDeleteConfirm && (
                  <div
                    id="inline-confirm-bulk-delete"
                    className="p-3 rounded-xl bg-red-950/50 border border-red-500/40 space-y-2.5 animate-in fade-in zoom-in-95 duration-150"
                  >
                    <div className="flex items-center gap-2 text-xs text-red-200">
                      <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0" />
                      <span>
                        Permanently delete <strong className="text-white">{selectedCardIds.length}</strong> conversation{' '}
                        {selectedCardIds.length === 1 ? 'session' : 'sessions'} and all transcripts?
                      </span>
                    </div>
                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        id="btn-cancel-confirm-bulk-delete"
                        onClick={() => setShowBulkDeleteConfirm(false)}
                        className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs text-white/80 transition-colors cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        id="btn-execute-confirm-bulk-delete"
                        onClick={handleExecuteBulkDelete}
                        className="px-3 py-1 rounded-lg bg-red-600 hover:bg-red-500 text-xs font-semibold text-white shadow-md transition-all cursor-pointer active:scale-95"
                      >
                        Yes, Delete ({selectedCardIds.length})
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              selectedConv && (
                <div className="mx-3 sm:mx-4 mt-3 p-3.5 rounded-2xl bg-gradient-to-r from-[#FF4E00]/10 via-[#8E2DE2]/10 to-transparent border border-white/10 shadow-lg">
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="flex items-center gap-1.5">
                      <div className="w-2 h-2 rounded-full bg-[#FF4E00] shadow-[0_0_8px_#FF4E00] animate-pulse" />
                      <span className="text-[10px] font-mono font-semibold uppercase tracking-wider text-orange-400">
                        Selected Transcript Session
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      {selectedConv.id === activeConversationId && (
                        <span className="text-[9px] font-mono font-semibold uppercase px-1.5 py-0.5 rounded bg-orange-500/20 text-orange-300 border border-orange-500/30">
                          Active
                        </span>
                      )}
                      {selectedConv.summary && (
                        <span className="text-[9px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                          <Sparkles className="w-2.5 h-2.5 text-emerald-400" />
                          <span>Summarized</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <h3 className="text-xs sm:text-sm font-semibold text-white truncate">
                        {selectedConv.title || 'Untitled Voice Session'}
                      </h3>
                      <p className="text-[10px] text-white/40 font-mono truncate">
                        {StorageService.getMessages(selectedConv.id).length} messages •{' '}
                        {formatTimestamp(selectedConv.updatedAt || selectedConv.createdAt)}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 flex-shrink-0">
                      {/* Export Dropdown / Trigger for Selected Session */}
                      <div className="relative">
                        <div className="flex items-center rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/15 shadow-sm transition-all">
                          <button
                            id="btn-export-selected-conversation"
                            onClick={() => setExportModalConv(selectedConv)}
                            className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white active:scale-95 cursor-pointer"
                            title="Export transcript as text (.txt) or JSON (.json)"
                          >
                            <Download className="w-3.5 h-3.5 text-cyan-400" />
                            <span>Export</span>
                          </button>
                          <button
                            id="btn-toggle-export-dropdown"
                            onClick={(e) => {
                              e.stopPropagation();
                              setExportDropdownId(exportDropdownId === 'banner' ? null : 'banner');
                            }}
                            className="px-1.5 py-2 border-l border-white/10 hover:bg-white/10 text-white/60 hover:text-white rounded-r-xl transition-colors cursor-pointer"
                            title="Quick export options"
                          >
                            <ChevronDown className="w-3 h-3" />
                          </button>
                        </div>

                        {/* Quick Export Dropdown Menu */}
                        {exportDropdownId === 'banner' && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="absolute right-0 top-full mt-1.5 w-48 rounded-2xl bg-[#141419] border border-white/15 shadow-2xl p-1.5 z-30 animate-in fade-in zoom-in-95 duration-150"
                          >
                            <button
                              id="btn-quick-export-txt"
                              onClick={(e) => handleQuickExport(selectedConv, 'txt', e)}
                              className="w-full text-left px-3 py-2 rounded-xl text-xs font-medium text-white/80 hover:text-white hover:bg-white/10 flex items-center justify-between transition-colors cursor-pointer"
                            >
                              <span className="flex items-center gap-2">
                                <FileText className="w-3.5 h-3.5 text-orange-400" />
                                <span>Plain Text</span>
                              </span>
                              <span className="text-[10px] font-mono text-white/40">.txt</span>
                            </button>
                            <button
                              id="btn-quick-export-json"
                              onClick={(e) => handleQuickExport(selectedConv, 'json', e)}
                              className="w-full text-left px-3 py-2 rounded-xl text-xs font-medium text-white/80 hover:text-white hover:bg-white/10 flex items-center justify-between transition-colors cursor-pointer"
                            >
                              <span className="flex items-center gap-2">
                                <FileCode className="w-3.5 h-3.5 text-cyan-400" />
                                <span>JSON Archive</span>
                              </span>
                              <span className="text-[10px] font-mono text-white/40">.json</span>
                            </button>
                            <div className="h-px bg-white/10 my-1" />
                            <button
                              id="btn-more-export-options"
                              onClick={() => {
                                setExportDropdownId(null);
                                setExportModalConv(selectedConv);
                              }}
                              className="w-full text-left px-3 py-2 rounded-xl text-xs font-medium text-white/60 hover:text-white hover:bg-white/10 flex items-center gap-2 transition-colors cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5 text-purple-400" />
                              <span>More Options...</span>
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Primary 'Summarize Conversation' Button */}
                      <button
                        id="btn-summarize-conversation"
                        onClick={() => handleSummarizeSession(selectedConv.id)}
                        disabled={isSummarizing && summarizingId === selectedConv.id}
                        className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#FF4E00] to-[#8E2DE2] hover:from-[#ff5e1a] hover:to-[#9a3ee4] border border-white/20 text-xs font-semibold text-white shadow-md active:scale-95 transition-all flex-shrink-0 cursor-pointer disabled:opacity-50"
                        title="Generate a bulleted summary of the selected transcript session using LLM"
                      >
                        {isSummarizing && summarizingId === selectedConv.id ? (
                          <>
                            <div className="w-3.5 h-3.5 rounded-full border-2 border-white border-t-transparent animate-spin" />
                            <span>Summarizing...</span>
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-3.5 h-3.5 text-yellow-200" />
                            <span>{selectedConv.summary ? 'View Summary' : 'Summarize Conversation'}</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              )
            )}

            {/* Session Cards Container */}
            <div className="flex-1 p-3 sm:p-4 overflow-y-auto space-y-2.5 scrollbar-thin scrollbar-thumb-white/10 hover:scrollbar-thumb-white/20">
              {filteredSessionData.length === 0 ? (
                <div className="h-full min-h-[220px] flex flex-col items-center justify-center text-center p-6 text-white/40">
                  <Sparkles className="w-8 h-8 mb-2 opacity-30 text-[#FF4E00]" />
                  <p className="text-xs font-semibold text-white/70 mb-1">
                    {searchQuery || selectedTag ? 'No matching sessions found' : 'No Transcripts Recorded Yet'}
                  </p>
                  <p className="text-[11px] text-white/40 max-w-xs leading-relaxed mb-3">
                    {searchQuery || selectedTag
                      ? 'Try selecting a different topic tag or adjusting your search keywords.'
                      : 'Every time you start a voice session or chat, it is automatically preserved here and auto-tagged by topic.'}
                  </p>
                  {searchQuery || selectedTag ? (
                    <button
                      onClick={() => {
                        setSearchQuery('');
                        setSelectedTag(null);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs text-white font-medium transition-all cursor-pointer"
                    >
                      Reset All Filters
                    </button>
                  ) : (
                    <button
                      onClick={() => {
                        onNewSession();
                        onClose();
                      }}
                      className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs text-white font-medium transition-all cursor-pointer"
                    >
                      Start New Session
                    </button>
                  )}
                </div>
              ) : (
                filteredSessionData.map(({ conv, messages: convMessages, matchExcerpt }) => {
                  const isActive = conv.id === activeConversationId;
                  const isSelected = conv.id === selectedSessionId;
                  const isCardChecked = selectedCardIds.includes(conv.id);
                  const lastMessage =
                    convMessages.length > 0 ? convMessages[convMessages.length - 1] : null;
                  const firstUserMsg = convMessages.find((m) => m.role === 'user');
                  const convTags = conv.tags && conv.tags.length > 0 ? conv.tags : ['Casual Chat'];

                  return (
                    <div
                      key={conv.id}
                      id={`transcript-card-${conv.id}`}
                      onClick={() => {
                        if (isSelectMode) {
                          handleToggleCardSelection(conv.id);
                        } else {
                          setSelectedSessionId(conv.id);
                        }
                      }}
                      className={`group relative p-3.5 sm:p-4 rounded-2xl border transition-all duration-200 cursor-pointer text-left ${
                        isSelectMode && isCardChecked
                          ? 'bg-gradient-to-r from-orange-500/20 via-white/[0.08] to-white/[0.04] border-[#FF4E00]/70 shadow-[0_4px_24px_rgba(255,78,0,0.25)] ring-1 ring-[#FF4E00]/50'
                          : isSelectMode
                          ? 'bg-black/40 hover:bg-white/[0.06] border-white/10 hover:border-[#FF4E00]/40'
                          : isSelected
                          ? 'bg-gradient-to-r from-white/[0.08] to-white/[0.04] border-orange-500/40 shadow-[0_4px_20px_rgba(255,78,0,0.15)] ring-1 ring-orange-500/20'
                          : 'bg-black/40 hover:bg-white/[0.05] border-white/[0.08] hover:border-white/20'
                      }`}
                    >
                      {/* Card Header */}
                      <div className="flex items-start justify-between gap-2 mb-1.5">
                        <div className="flex items-center gap-2 min-w-0">
                          {/* Selection Checkbox Indicator */}
                          {isSelectMode ? (
                            <div
                              id={`checkbox-select-${conv.id}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleToggleCardSelection(conv.id);
                              }}
                              className={`w-5 h-5 rounded-lg border flex items-center justify-center flex-shrink-0 transition-all cursor-pointer ${
                                isCardChecked
                                  ? 'bg-[#FF4E00] border-[#FF4E00] text-black shadow-[0_0_8px_rgba(255,78,0,0.5)] scale-105'
                                  : 'bg-white/[0.06] border-white/30 hover:border-white/60 hover:bg-white/10'
                              }`}
                              title={isCardChecked ? 'Unmark this session card' : 'Mark this session card for bulk delete'}
                            >
                              {isCardChecked && <Check className="w-3.5 h-3.5 stroke-[3] text-black" />}
                            </div>
                          ) : (
                            <div
                              className={`w-2 h-2 rounded-full flex-shrink-0 ${
                                isActive
                                  ? 'bg-[#FF4E00] shadow-[0_0_8px_#FF4E00] animate-pulse'
                                  : isSelected
                                  ? 'bg-orange-400/80'
                                  : 'bg-white/30'
                              }`}
                            />
                          )}

                          <h3 className="text-xs sm:text-sm font-semibold text-white/95 group-hover:text-white truncate">
                            {conv.title || 'Untitled Voice Session'}
                          </h3>
                        </div>

                        <div className="flex items-center gap-1.5 flex-shrink-0">
                          {isActive && (
                            <span className="text-[9px] font-mono font-semibold uppercase px-1.5 py-0.5 rounded bg-orange-500/20 text-orange-300 border border-orange-500/30">
                              Active
                            </span>
                          )}

                          {conv.summary && (
                            <span className="text-[9px] font-mono px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-0.5">
                              <Sparkles className="w-2.5 h-2.5" />
                              <span>Summary</span>
                            </span>
                          )}

                          <span className="text-[10px] font-mono text-white/40 flex items-center gap-1">
                            <Clock className="w-2.5 h-2.5" />
                            {formatTimestamp(conv.updatedAt || conv.createdAt)}
                          </span>

                          {/* Delete Session Card (hidden in select mode to avoid ambiguity) */}
                          {!isSelectMode && (
                            <button
                              id={`btn-delete-card-${conv.id}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeleteSession(conv.id);
                              }}
                              className="p-1 rounded-lg text-white/30 hover:text-red-400 hover:bg-red-500/10 transition-colors opacity-0 group-hover:opacity-100 cursor-pointer"
                              title="Delete this session transcript card"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Auto-Assigned Topic Tag Badges */}
                      <div className="flex flex-wrap items-center gap-1 mb-2">
                        {convTags.map((tag) => (
                          <span
                            key={tag}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedTag(tag);
                            }}
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium border cursor-pointer transition-transform hover:scale-105 active:scale-95 ${getTagStyle(
                              tag,
                              selectedTag === tag
                            )}`}
                            title={`Click to filter by #${tag}`}
                          >
                            <Hash className="w-2 h-2 opacity-60" />
                            <span>{tag}</span>
                          </span>
                        ))}
                      </div>

                      {/* Matched Content Callout Snippet (when matching query from inside chat content) */}
                      {matchExcerpt && (
                        <div className="mb-2 px-2.5 py-1.5 rounded-lg bg-orange-500/10 border border-orange-500/20 text-[11px] text-orange-200/90 leading-relaxed font-normal">
                          <span className="text-[9px] font-mono font-semibold text-orange-400 uppercase mr-1">
                            Match ({matchExcerpt.role}):
                          </span>
                          <span>{matchExcerpt.text}</span>
                        </div>
                      )}

                      {/* Dialogue Preview Snippet */}
                      {!matchExcerpt && (
                        <div className="text-[11px] text-white/60 line-clamp-2 leading-relaxed mb-2.5 font-normal">
                          {lastMessage ? (
                            <span>
                              <strong className="text-white/80 font-mono text-[10px]">
                                {lastMessage.role === 'user' ? 'User: ' : 'Ultron: '}
                              </strong>
                              {lastMessage.text}
                            </span>
                          ) : firstUserMsg ? (
                            <span>{firstUserMsg.text}</span>
                          ) : (
                            <span className="italic text-white/30">Empty session transcript</span>
                          )}
                        </div>
                      )}

                      {/* Card Footer: Metrics & Action Buttons */}
                      <div className="flex items-center justify-between pt-2 border-t border-white/[0.04] text-[10px] font-mono text-white/40">
                        <span className="flex items-center gap-1">
                          <MessageSquare className="w-3 h-3 text-cyan-400" />
                          <span>
                            {convMessages.length} {convMessages.length === 1 ? 'message' : 'messages'}
                          </span>
                        </span>

                        {isSelectMode ? (
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`text-[10px] font-sans font-medium px-2 py-0.5 rounded-md border transition-all ${
                                isCardChecked
                                  ? 'bg-orange-500/20 text-orange-300 border-orange-500/30'
                                  : 'text-white/40 border-white/10'
                              }`}
                            >
                              {isCardChecked ? 'Marked for deletion' : 'Click card to select'}
                            </span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2">
                            {/* Quick Export on Card */}
                            <button
                              id={`btn-card-export-${conv.id}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                setExportModalConv(conv);
                              }}
                              className="flex items-center gap-1 px-2 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.10] text-white/70 hover:text-white border border-white/10 text-[11px] font-medium transition-all active:scale-95 cursor-pointer"
                              title="Export conversation transcript"
                            >
                              <Download className="w-3 h-3 text-cyan-400" />
                              <span className="hidden xs:inline">Export</span>
                            </button>

                            {/* Summarize Conversation Button on Card */}
                            <button
                              id={`btn-card-summarize-${conv.id}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSummarizeSession(conv.id);
                              }}
                              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-white/80 hover:text-white border border-white/10 text-[11px] font-medium transition-all active:scale-95 cursor-pointer"
                              title="Generate or view bulleted summary"
                            >
                              <Sparkles className="w-3 h-3 text-[#FF4E00]" />
                              <span>{conv.summary ? 'View Summary' : 'Summarize'}</span>
                            </button>

                            {/* Open Dialogue Action */}
                            <button
                              id={`btn-card-open-${conv.id}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                onSelectSession(conv.id);
                                onClose();
                              }}
                              className="text-[#FF4E00] hover:text-white flex items-center gap-0.5 group-hover:translate-x-0.5 transition-transform font-medium cursor-pointer"
                              title="Open dialogue in active chat panel"
                            >
                              <span>Open</span>
                              <ChevronRight className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )
      ) : (
        /* ============================================================
           TELEMETRY & EXECUTION LOGS TAB
           ============================================================ */
        <div className="flex-1 flex flex-col min-h-0 p-4 sm:p-5 overflow-hidden">
          <div className="flex items-center justify-between pb-3 mb-3 border-b border-white/[0.06]">
            <div className="flex items-center gap-2">
              <Terminal className="w-4 h-4 text-[#FF4E00]" />
              <span className="text-xs font-mono font-semibold uppercase tracking-wider text-white">
                Live Active Tools ({activeToolEvents.length})
              </span>
            </div>
            <div className="flex items-center gap-2">
              {activeConv && (
                <button
                  id="btn-telemetry-export-transcript"
                  onClick={() => setExportModalConv(activeConv)}
                  className="text-[11px] font-mono text-cyan-400/80 hover:text-cyan-300 transition-colors flex items-center gap-1 cursor-pointer"
                  title="Export active session transcript as TXT or JSON"
                >
                  <Download className="w-3 h-3" />
                  <span>Export Transcript</span>
                </button>
              )}
              <button
                onClick={onClearHistory}
                className="text-[11px] font-mono text-white/40 hover:text-red-400 transition-colors flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                <span>Clear Current Session</span>
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 font-mono text-xs scrollbar-thin scrollbar-thumb-white/10">
            {activeToolEvents.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-6 text-white/40">
                <Terminal className="w-8 h-8 mb-2 opacity-30 text-[#8E2DE2]" />
                <p className="text-xs font-semibold text-white/70 mb-1">
                  No Tool Invocations Yet
                </p>
                <p className="text-[11px] text-white/40 max-w-xs leading-relaxed">
                  When Ultron executes system tools (volume, apps, notes, images, or timers), live execution traces will stream here.
                </p>
              </div>
            ) : (
              activeToolEvents.map((evt) => (
                <div
                  key={evt.id}
                  className="p-3 rounded-xl bg-black/50 border border-white/10 text-white/80 space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {evt.status === 'success' ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#34C759]" />
                      ) : evt.status === 'error' ? (
                        <AlertCircle className="w-3.5 h-3.5 text-red-400" />
                      ) : (
                        <div className="w-3.5 h-3.5 rounded-full border-2 border-[#8E2DE2] border-t-transparent animate-spin" />
                      )}
                      <span className="font-semibold text-white">{evt.name}</span>
                    </div>
                    <span className="text-[10px] text-white/40 font-mono">
                      {formatTimestamp(evt.timestamp)}
                    </span>
                  </div>

                  <div className="p-2 rounded bg-black/40 border border-white/5 text-[11px] text-white/60 overflow-x-auto">
                    <div>
                      <strong className="text-white/40">Args: </strong>
                      {JSON.stringify(evt.args)}
                    </div>
                    {evt.result && (
                      <div className="mt-1">
                        <strong className="text-[#34C759]/70">Result: </strong>
                        {JSON.stringify(evt.result)}
                      </div>
                    )}
                    {evt.error && (
                      <div className="mt-1 text-red-400">
                        <strong>Error: </strong>
                        {evt.error}
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Export Transcript Modal */}
      <ExportTranscriptModal
        isOpen={exportModalConv !== null}
        onClose={() => setExportModalConv(null)}
        conversation={exportModalConv}
        messages={exportModalConv ? getSessionMessages(exportModalConv.id) : []}
      />
    </aside>
  );
};
