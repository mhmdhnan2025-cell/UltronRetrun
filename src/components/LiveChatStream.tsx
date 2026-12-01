import React, { useEffect, useRef, useState } from 'react';
import {
  Sparkles,
  User,
  ArrowDown,
  Trash2,
  Mic,
  Plus,
  Volume2,
  Bot,
  X,
} from 'lucide-react';
import { AssistantEmotion, AssistantState, ChatMessage, GeneratedImageItem } from '../types';
import { ChatMessageItem } from './ChatMessageItem';
import { devanagariToRomanUrdu } from '../utils/transliterate';

interface LiveChatStreamProps {
  messages: ChatMessage[];
  state: AssistantState;
  emotion: AssistantEmotion;
  interimTranscript: string;
  isStreamingResponse: boolean;
  activeConversationTitle?: string;
  activePlayingMessageId?: string | null;
  onClearHistory: () => void;
  onNewChat: () => void;
  onClose?: () => void;
  onPlayVoice?: (text: string, messageId?: string) => void;
  onStopAudio?: () => void;
  onOpenImageInStudio?: (image: GeneratedImageItem) => void;
  onOpenLightbox?: (image: GeneratedImageItem) => void;
}

export const LiveChatStream: React.FC<LiveChatStreamProps> = ({
  messages,
  state,
  emotion,
  interimTranscript,
  isStreamingResponse,
  activeConversationTitle,
  activePlayingMessageId,
  onClearHistory,
  onNewChat,
  onClose,
  onPlayVoice,
  onStopAudio,
  onOpenImageInStudio,
  onOpenLightbox,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const [autoScroll, setAutoScroll] = useState(true);

  // Handle user scroll detection
  const handleScroll = () => {
    if (!containerRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = containerRef.current;
    const isNearBottom = scrollHeight - scrollTop - clientHeight < 96;
    setShowScrollBottom(!isNearBottom);
    setAutoScroll(isNearBottom);
  };

  // Smoothly keep pinned to bottom without fighting scroll animation during rapid streaming
  useEffect(() => {
    if (!autoScroll || !containerRef.current) return;
    const el = containerRef.current;
    if (isStreamingResponse) {
      el.scrollTop = el.scrollHeight;
    } else {
      el.scrollTo({
        top: el.scrollHeight,
        behavior: 'smooth',
      });
    }
  }, [messages, interimTranscript, state, isStreamingResponse, autoScroll]);

  const scrollToBottom = () => {
    if (containerRef.current) {
      containerRef.current.scrollTo({
        top: containerRef.current.scrollHeight,
        behavior: 'smooth',
      });
      setAutoScroll(true);
      setShowScrollBottom(false);
    }
  };

  return (
    <div className="relative w-full h-full flex flex-col min-h-0 bg-black/40 backdrop-blur-2xl rounded-3xl border border-white/[0.08] shadow-2xl overflow-hidden">
      {/* Top Conversation Stream Header */}
      <div className="flex items-center justify-between px-4 sm:px-5 py-3 border-b border-white/[0.06] bg-white/[0.02]">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`w-2 h-2 rounded-full flex-shrink-0 ${
              state === 'SPEAKING'
                ? 'bg-[#FF4E00] shadow-[0_0_8px_#FF4E00] animate-pulse'
                : state === 'LISTENING'
                ? 'bg-[#34C759] shadow-[0_0_8px_#34C759]'
                : state === 'EXECUTING'
                ? 'bg-[#8E2DE2] shadow-[0_0_8px_#8E2DE2]'
                : state === 'UNDERSTANDING'
                ? 'bg-purple-400 shadow-[0_0_8px_#A855F7]'
                : 'bg-white/40'
            }`}
          />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-white/90 truncate">
            {activeConversationTitle || 'Synchronized Dialogue'}
          </h2>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-white/50 flex-shrink-0">
            {messages.length} {messages.length === 1 ? 'msg' : 'msgs'}
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
          <button
            id="btn-stream-new-chat"
            onClick={onNewChat}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/[0.05] hover:bg-white/[0.10] border border-white/10 text-[11px] text-white/80 hover:text-white transition-colors"
            title="Start New Chat"
          >
            <Plus className="w-3 h-3 text-[#FF4E00]" />
            <span className="hidden sm:inline">New Chat</span>
          </button>

          {messages.length > 0 && (
            <button
              id="btn-clear-chat-history"
              onClick={onClearHistory}
              className="p-1.5 rounded-lg text-white/40 hover:text-white hover:bg-white/10 transition-colors flex items-center gap-1 text-[11px]"
              title="Clear Message History"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Clear</span>
            </button>
          )}

          {/* Close Panel Button */}
          {onClose && (
            <button
              id="btn-close-live-stream-panel"
              onClick={onClose}
              className="p-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.14] text-white/70 hover:text-white border border-white/10 transition-all shadow-sm active:scale-95 flex items-center gap-1"
              title="Close panel (History is preserved in Transcript)"
            >
              <X className="w-3.5 h-3.5" />
              <span className="hidden sm:inline text-[11px] font-medium">Close</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Scrollable Messages Container */}
      <div
        ref={containerRef}
        onScroll={handleScroll}
        className="flex-1 p-4 sm:p-6 overflow-y-auto space-y-2 scrollbar-thin scrollbar-thumb-white/10 hover:scrollbar-thumb-white/20"
      >
        {messages.length === 0 && !interimTranscript && state !== 'UNDERSTANDING' ? (
          <div className="h-full min-h-[220px] flex flex-col items-center justify-center text-center p-6 text-white/40 select-none">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-[#FF4E00]/20 to-[#8E2DE2]/20 border border-white/10 flex items-center justify-center mb-4 shadow-xl">
              <Bot className="w-7 h-7 text-white/70" />
            </div>
            <h3 className="text-sm font-semibold text-white/80 mb-1">
              Live Voice & Conversation History
            </h3>
            <p className="text-xs text-white/40 max-w-sm leading-relaxed mb-3">
              Speak into your microphone or type a message. All spoken user speech and AI responses appear here in real time and are saved automatically.
            </p>
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/[0.04] border border-white/[0.08] text-[11px] font-mono text-white/60">
              <Mic className="w-3.5 h-3.5 text-[#34C759]" />
              <span>English & Urdu Speech Supported</span>
            </div>
          </div>
        ) : (
          messages.map((msg) => {
            const isPlayingThisMessage =
              activePlayingMessageId === msg.id ||
              (state === 'SPEAKING' && msg.isStreaming && msg.role === 'model');

            return (
              <ChatMessageItem
                key={msg.id}
                message={msg}
                isPlayingAudio={isPlayingThisMessage}
                onPlayVoice={onPlayVoice}
                onStopAudio={onStopAudio}
                onOpenImageInStudio={onOpenImageInStudio}
                onOpenLightbox={onOpenLightbox}
              />
            );
          })
        )}

        {/* Real-time Interim User Speech Bubble (Live User STT In Progress) */}
        {interimTranscript && (
          <div className="w-full flex flex-col items-end my-3 animate-in fade-in slide-in-from-bottom-2 duration-150">
            <div className="flex items-center gap-2 mb-1 px-2 text-[11px] font-mono text-cyan-300">
              <div className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping" />
                <span className="font-semibold tracking-wider uppercase">Listening...</span>
              </div>
              <div className="flex items-center gap-0.5 ml-1">
                <span className="w-0.5 h-2 bg-cyan-400 animate-pulse" />
                <span className="w-0.5 h-3.5 bg-cyan-300 animate-pulse delay-75" />
                <span className="w-0.5 h-2 bg-cyan-400 animate-pulse delay-150" />
              </div>
            </div>

            <div className="max-w-[90%] sm:max-w-[85%] rounded-2xl rounded-tr-sm px-4 py-3 bg-[#0e273c]/90 border border-cyan-400/50 shadow-[0_0_20px_rgba(6,182,212,0.25)] text-cyan-50">
              <p className="text-sm italic text-cyan-100 font-normal leading-relaxed">
                "{devanagariToRomanUrdu(interimTranscript)}"
              </p>
            </div>
          </div>
        )}

        {/* Active Assistant Generating / Thinking Indicator */}
        {state === 'UNDERSTANDING' && !isStreamingResponse && (
          <div className="w-full flex flex-col items-start my-3 animate-in fade-in duration-200">
            <div className="flex items-center gap-2 mb-1 px-2 text-[11px] font-mono text-purple-300">
              <div className="w-3.5 h-3.5 rounded-full bg-gradient-to-tr from-[#FF4E00] to-[#8E2DE2] flex items-center justify-center">
                <Sparkles className="w-2 h-2 text-white" />
              </div>
              <span className="font-semibold tracking-wider uppercase">Ultron is thinking...</span>
            </div>

            <div className="rounded-2xl rounded-tl-sm px-4 py-3 bg-white/[0.05] border border-purple-500/30 flex items-center gap-3">
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-purple-400 animate-bounce" />
                <span className="w-2 h-2 rounded-full bg-purple-400 animate-bounce [animation-delay:0.2s]" />
                <span className="w-2 h-2 rounded-full bg-purple-400 animate-bounce [animation-delay:0.4s]" />
              </div>
              <span className="text-xs text-purple-200/70 font-mono">
                Formulating response & tool synthesis
              </span>
            </div>
          </div>
        )}

        {/* Active Speaking Indicator when Model is vocalizing */}
        {state === 'SPEAKING' && (
          <div className="w-full flex items-center gap-2 my-2 px-3 py-1.5 rounded-xl bg-orange-500/10 border border-orange-500/20 text-[11px] font-mono text-orange-300 animate-pulse">
            <Volume2 className="w-3.5 h-3.5 text-[#FF4E00]" />
            <span>Ultron vocal playback active (24kHz Live Audio)</span>
          </div>
        )}
      </div>

      {/* Floating "Scroll to Bottom" button if user scrolled up */}
      {showScrollBottom && (
        <button
          onClick={scrollToBottom}
          className="absolute bottom-4 right-4 z-20 p-2 rounded-full bg-[#FF4E00] text-white shadow-[0_4px_16px_rgba(255,78,0,0.5)] hover:scale-105 active:scale-95 transition-all flex items-center gap-1.5 text-xs font-medium px-3"
          title="Scroll to latest messages"
        >
          <ArrowDown className="w-3.5 h-3.5" />
          <span>New messages</span>
        </button>
      )}
    </div>
  );
};
