import React, { useState } from 'react';
import {
  X,
  Download,
  FileText,
  FileCode,
  Copy,
  Check,
  Calendar,
  Clock,
  Hash,
  Sparkles,
  MessageSquare,
  ShieldCheck,
  AlertCircle,
} from 'lucide-react';
import { ChatMessage, Conversation } from '../types';
import {
  exportTranscriptAsText,
  exportTranscriptAsJson,
  copyTranscriptToClipboard,
  formatFullDateTime,
} from '../utils/transcriptExport';
import { toastManager } from '../services/toastService';

interface ExportTranscriptModalProps {
  isOpen: boolean;
  onClose: () => void;
  conversation: Conversation | null;
  messages: ChatMessage[];
}

export const ExportTranscriptModal: React.FC<ExportTranscriptModalProps> = ({
  isOpen,
  onClose,
  conversation,
  messages,
}) => {
  const [copied, setCopied] = useState(false);
  const [lastExportedFormat, setLastExportedFormat] = useState<'txt' | 'json' | null>(null);

  if (!isOpen || !conversation) return null;

  const handleExportText = () => {
    try {
      exportTranscriptAsText(conversation, messages);
      setLastExportedFormat('txt');
      toastManager.success(
        `Exported transcript as text file (.txt)`,
        'Transcript Archive'
      );
      setTimeout(() => setLastExportedFormat(null), 2500);
    } catch (err: any) {
      toastManager.error(
        err.message || 'Failed to export text transcript',
        'Export Error'
      );
    }
  };

  const handleExportJson = () => {
    try {
      exportTranscriptAsJson(conversation, messages);
      setLastExportedFormat('json');
      toastManager.success(
        `Exported full session archive as JSON (.json)`,
        'Transcript Archive'
      );
      setTimeout(() => setLastExportedFormat(null), 2500);
    } catch (err: any) {
      toastManager.error(
        err.message || 'Failed to export JSON archive',
        'Export Error'
      );
    }
  };

  const handleCopyClipboard = async () => {
    const ok = await copyTranscriptToClipboard(conversation, messages);
    if (ok) {
      setCopied(true);
      toastManager.success('Transcript copied to clipboard', 'Clipboard');
      setTimeout(() => setCopied(false), 2000);
    } else {
      toastManager.error('Failed to copy to clipboard', 'Clipboard');
    }
  };

  const totalWords = messages.reduce((acc, m) => {
    return acc + (m.text ? m.text.trim().split(/\s+/).length : 0);
  }, 0);

  const toolExecCount = messages.reduce(
    (acc, m) => acc + (m.toolCalls?.length || 0),
    0
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-transcript-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-md animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        id="export-transcript-modal-dialog"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-[#0d0d11] border border-white/15 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-200"
      >
        {/* Modal Header */}
        <div className="p-5 border-b border-white/10 flex items-center justify-between bg-white/[0.02]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#FF4E00]/20 to-[#8E2DE2]/20 border border-white/10 flex items-center justify-center text-[#FF4E00] shadow-[0_0_15px_rgba(255,78,0,0.2)]">
              <Download className="w-5 h-5" />
            </div>
            <div>
              <h2
                id="export-transcript-title"
                className="text-sm sm:text-base font-semibold uppercase tracking-wider text-white"
              >
                Export Chat Transcript
              </h2>
              <p className="text-xs text-white/50 font-mono">
                Archive dialogue and metadata for offline records
              </p>
            </div>
          </div>

          <button
            id="btn-close-export-transcript-modal"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-white/70 hover:text-white border border-white/10 transition-all cursor-pointer active:scale-95"
            title="Close Export Dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-4 scrollbar-thin scrollbar-thumb-white/10">
          {/* Selected Session Metadata Summary Card */}
          <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/[0.08] space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[#FF4E00] flex items-center gap-1">
                <MessageSquare className="w-3 h-3 text-[#FF4E00]" />
                <span>Session to Export</span>
              </span>
              <span className="text-[10px] font-mono text-white/40">
                ID: {conversation.id.slice(0, 16)}...
              </span>
            </div>

            <h3 className="text-sm font-semibold text-white truncate">
              {conversation.title || 'Untitled Conversation Session'}
            </h3>

            {/* Quick Stats Pill Row */}
            <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] font-mono text-white/60">
              <span className="flex items-center gap-1 bg-black/40 px-2.5 py-1 rounded-lg border border-white/5">
                <MessageSquare className="w-3 h-3 text-cyan-400" />
                <span>{messages.length} messages</span>
              </span>
              <span className="flex items-center gap-1 bg-black/40 px-2.5 py-1 rounded-lg border border-white/5">
                <Clock className="w-3 h-3 text-amber-400" />
                <span>~{totalWords} words</span>
              </span>
              {toolExecCount > 0 && (
                <span className="flex items-center gap-1 bg-black/40 px-2.5 py-1 rounded-lg border border-white/5">
                  <Sparkles className="w-3 h-3 text-purple-400" />
                  <span>{toolExecCount} tools</span>
                </span>
              )}
              <span className="flex items-center gap-1 bg-black/40 px-2.5 py-1 rounded-lg border border-white/5">
                <Calendar className="w-3 h-3 text-emerald-400" />
                <span>{formatFullDateTime(conversation.updatedAt || conversation.createdAt)}</span>
              </span>
            </div>

            {/* Topic Tags */}
            {conversation.tags && conversation.tags.length > 0 && (
              <div className="flex flex-wrap gap-1 pt-1">
                {conversation.tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium bg-white/5 text-white/70 border border-white/10"
                  >
                    <Hash className="w-2 h-2 opacity-50" />
                    <span>{tag}</span>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Export Options Grid */}
          <div className="space-y-3">
            <span className="text-xs font-semibold text-white/80 uppercase tracking-wider block">
              Choose Export Format
            </span>

            {/* Option 1: Plain Text (.txt) */}
            <div
              id="export-card-text"
              onClick={handleExportText}
              className="group p-4 rounded-2xl bg-white/[0.03] hover:bg-white/[0.07] border border-white/10 hover:border-white/20 transition-all cursor-pointer flex items-start gap-4 active:scale-[0.99]"
            >
              <div className="w-10 h-10 rounded-xl bg-orange-500/15 border border-orange-500/30 text-[#FF4E00] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <FileText className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <h4 className="text-xs sm:text-sm font-semibold text-white group-hover:text-[#FF4E00] transition-colors flex items-center gap-2">
                    <span>Plain Text Transcript</span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-orange-500/20 text-orange-300 border border-orange-500/30">
                      .txt
                    </span>
                  </h4>
                  <button
                    type="button"
                    id="btn-download-txt"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleExportText();
                    }}
                    className="px-3 py-1 rounded-xl bg-gradient-to-r from-[#FF4E00] to-[#FF8700] hover:opacity-90 text-white text-[11px] font-semibold flex items-center gap-1.5 shadow-sm cursor-pointer transition-transform active:scale-95"
                  >
                    {lastExportedFormat === 'txt' ? (
                      <>
                        <Check className="w-3 h-3 text-white" />
                        <span>Saved</span>
                      </>
                    ) : (
                      <>
                        <Download className="w-3 h-3" />
                        <span>Download</span>
                      </>
                    )}
                  </button>
                </div>
                <p className="text-xs text-white/60 leading-relaxed">
                  Clean, human-readable conversation transcript with speaker headers, chronological timestamps, tool execution details, and AI summary. Perfect for notes, emails, or reading.
                </p>
              </div>
            </div>

            {/* Option 2: Structured JSON (.json) */}
            <div
              id="export-card-json"
              onClick={handleExportJson}
              className="group p-4 rounded-2xl bg-white/[0.03] hover:bg-white/[0.07] border border-white/10 hover:border-white/20 transition-all cursor-pointer flex items-start gap-4 active:scale-[0.99]"
            >
              <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <FileCode className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <h4 className="text-xs sm:text-sm font-semibold text-white group-hover:text-cyan-300 transition-colors flex items-center gap-2">
                    <span>Structured JSON Archive</span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                      .json
                    </span>
                  </h4>
                  <button
                    type="button"
                    id="btn-download-json"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleExportJson();
                    }}
                    className="px-3 py-1 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:opacity-90 text-white text-[11px] font-semibold flex items-center gap-1.5 shadow-sm cursor-pointer transition-transform active:scale-95"
                  >
                    {lastExportedFormat === 'json' ? (
                      <>
                        <Check className="w-3 h-3 text-white" />
                        <span>Saved</span>
                      </>
                    ) : (
                      <>
                        <Download className="w-3 h-3" />
                        <span>Download</span>
                      </>
                    )}
                  </button>
                </div>
                <p className="text-xs text-white/60 leading-relaxed">
                  Full machine-readable archival schema including session IDs, epoch timestamps, emotion states, tool parameters, results, and generated image metadata. Ideal for developers and backup.
                </p>
              </div>
            </div>
          </div>

          {/* Quick Copy to Clipboard Alternative */}
          <div className="pt-2 flex items-center justify-between p-3.5 rounded-2xl bg-black/40 border border-white/[0.06]">
            <div className="flex items-center gap-2 text-xs text-white/70">
              <Copy className="w-3.5 h-3.5 text-white/40" />
              <span>Quick copy without downloading a file</span>
            </div>

            <button
              id="btn-copy-transcript-text"
              onClick={handleCopyClipboard}
              className="px-3 py-1.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] text-white text-xs font-medium border border-white/10 flex items-center gap-1.5 transition-all cursor-pointer active:scale-95"
              title="Copy formatted transcript text to clipboard"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-300 font-mono text-[11px]">Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Text</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-4 border-t border-white/10 flex items-center justify-between bg-white/[0.02] text-xs text-white/40 font-mono">
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#34C759]" />
            <span>Client-side local archival</span>
          </span>
          <button
            id="btn-done-export-transcript"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-medium border border-white/15 transition-all cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
