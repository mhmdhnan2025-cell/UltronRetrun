import React, { useState } from 'react';
import {
  Mic,
  MicOff,
  Eye,
  EyeOff,
  Sliders,
  Send,
  Sparkles,
  Radio,
  Power,
  Globe,
} from 'lucide-react';
import { AssistantState } from '../types';

interface ControlBarProps {
  state: AssistantState;
  isConnected: boolean;
  isMuted: boolean;
  screenActive: boolean;
  onToggleLive: () => void;
  onToggleMute: () => void;
  onToggleScreen: () => void;
  onOpenWindowsDeck: () => void;
  onOpenBrowserTabs?: () => void;
  onOpenImageStudio?: () => void;
  onSendTextMessage: (text: string) => void;
  onSendQuickPrompt?: (prompt: string) => void;
}

export const ControlBar: React.FC<ControlBarProps> = ({
  state,
  isConnected,
  isMuted,
  screenActive,
  onToggleLive,
  onToggleMute,
  onToggleScreen,
  onOpenWindowsDeck,
  onOpenBrowserTabs,
  onOpenImageStudio,
  onSendTextMessage,
  onSendQuickPrompt,
}) => {
  const [inputText, setInputText] = useState('');

  const handleTextSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;
    onSendTextMessage(inputText.trim());
    setInputText('');
  };

  const quickSuggestions = [
    'Create an image of a cyberpunk girl with glowing neon visor in rainy Neo-Tokyo',
    'Open Google Chrome and search AI news',
    'Aik futuristic supercar ki photo banao',
    'Set system volume to 60 percent',
    'Yaar weather check karo aur batao',
    'Open Visual Studio Code',
    'Take a screenshot of my screen and summarize it',
  ];
  const [suggestionIdx, setSuggestionIdx] = useState(0);

  const cycleSuggestion = () => {
    setSuggestionIdx((prev) => (prev + 1) % quickSuggestions.length);
  };

  return (
    <footer className="relative z-20 w-full max-w-4xl mx-auto px-4 sm:px-6 pb-6 pt-2 flex flex-col items-center gap-3">
      {/* Quick Interactive Prompt Pill */}
      <div className="w-full bg-white/[0.04] backdrop-blur-2xl rounded-full px-4 sm:px-5 py-2 border border-white/10 flex items-center justify-between gap-3 shadow-2xl transition-all focus-within:border-white/30 focus-within:bg-white/[0.07]">
        {/* Status Dot */}
        <div className="flex items-center gap-2 flex-shrink-0">
          <div
            className={`w-2 h-2 rounded-full transition-all ${
              isConnected
                ? state === 'SPEAKING'
                  ? 'bg-[#FF4E00] shadow-[0_0_8px_#FF4E00] animate-pulse'
                  : state === 'LISTENING'
                  ? 'bg-[#34C759] shadow-[0_0_8px_#34C759]'
                  : state === 'EXECUTING'
                  ? 'bg-[#8E2DE2] shadow-[0_0_8px_#8E2DE2]'
                  : 'bg-[#FF4E00]'
                : 'bg-white/30'
            }`}
          />
          <span className="text-[10px] uppercase font-mono tracking-widest text-white/40 hidden sm:inline">
            {isConnected ? state : 'STANDBY'}
          </span>
        </div>

        {/* Text Input / Quick Ask Form */}
        <form onSubmit={handleTextSubmit} className="flex-1 flex items-center gap-2 min-w-0">
          <input
            id="prompt-pill-input"
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder={quickSuggestions[suggestionIdx]}
            className="w-full bg-transparent text-xs sm:text-sm text-white/90 placeholder-white/40 tracking-wide outline-none truncate"
          />
          {inputText.trim() ? (
            <button
              type="submit"
              id="btn-pill-submit"
              className="p-1.5 rounded-full bg-[#FF4E00] hover:bg-[#FF4E00]/80 text-white transition-all shadow-[0_0_10px_rgba(255,78,0,0.4)] flex-shrink-0"
              title="Send message"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              id="btn-pill-mic"
              onClick={onToggleMute}
              className={`p-1.5 rounded-full transition-all flex-shrink-0 ${
                !isMuted
                  ? 'text-emerald-400 bg-emerald-500/20 shadow-[0_0_10px_rgba(16,185,129,0.4)]'
                  : 'text-white/40 hover:text-white/80 hover:bg-white/10'
              }`}
              title={isMuted ? 'Speak to Assistant (Voice Input)' : 'Listening... (Click to mute)'}
            >
              {isMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
            </button>
          )}
        </form>

        {/* Cycle Suggestions */}
        <button
          type="button"
          onClick={cycleSuggestion}
          className="text-white/30 hover:text-white/70 p-1 transition-colors flex-shrink-0"
          title="Next prompt suggestion"
        >
          <Sparkles className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Modern Apple-style Floating Action Dock */}
      <div className="flex items-center gap-2 sm:gap-3 bg-black/60 backdrop-blur-3xl p-1.5 sm:p-2 rounded-full border border-white/10 shadow-2xl">
        {/* Master Live Voice Session Button */}
        <button
          id="btn-master-session"
          onClick={onToggleLive}
          className={`flex items-center gap-2 px-4 sm:px-6 py-2 sm:py-2.5 rounded-full text-xs font-semibold uppercase tracking-wider transition-all duration-300 ${
            isConnected
              ? 'bg-[#FF4E00] text-white shadow-[0_0_24px_rgba(255,78,0,0.6)] hover:bg-[#FF4E00]/90'
              : 'bg-white/10 text-white hover:bg-white/20 hover:border-white/30 border border-white/10'
          }`}
        >
          {isConnected ? (
            <>
              <Radio className="w-3.5 h-3.5 animate-pulse text-white" />
              <span>Live Session Active</span>
            </>
          ) : (
            <>
              <Power className="w-3.5 h-3.5 text-white/80" />
              <span>Start Session</span>
            </>
          )}
        </button>

        <div className="w-[1px] h-5 bg-white/15 mx-0.5" />

        {/* Mute Microphone Button */}
        <button
          id="btn-deck-mute"
          onClick={onToggleMute}
          className={`p-2 sm:p-2.5 rounded-full transition-all ${
            isMuted
              ? 'bg-red-500/20 text-red-400 border border-red-500/40 shadow-[0_0_12px_rgba(239,68,68,0.3)]'
              : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 shadow-[0_0_12px_rgba(16,185,129,0.3)]'
          }`}
          title={isMuted ? 'Unmute Microphone (Ctrl+Space)' : 'Mute Microphone (Ctrl+Space)'}
        >
          {isMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
        </button>

        {/* Screen Awareness Vision Toggle */}
        <button
          id="btn-deck-screen"
          onClick={onToggleScreen}
          disabled={!isConnected}
          className={`flex items-center gap-1.5 px-3 py-2 sm:py-2.5 rounded-full text-xs font-medium transition-all ${
            !isConnected
              ? 'opacity-40 cursor-not-allowed text-white/30'
              : screenActive
              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-[0_0_15px_rgba(16,185,129,0.3)]'
              : 'bg-white/5 hover:bg-white/15 text-white/80'
          }`}
          title="Share Screen with Gemini Live Vision"
        >
          {screenActive ? <Eye className="w-4 h-4 text-emerald-400" /> : <EyeOff className="w-4 h-4" />}
          <span className="hidden md:inline text-[11px] uppercase tracking-wider">
            {screenActive ? 'Vision On' : 'Vision'}
          </span>
        </button>

        {/* Image Studio Launcher */}
        {onOpenImageStudio && (
          <button
            id="btn-deck-image-studio"
            onClick={onOpenImageStudio}
            className="p-2 sm:p-2.5 rounded-full bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 hover:text-cyan-200 border border-cyan-500/30 transition-all"
            title="Open Image Studio (Create & Edit Visuals)"
          >
            <Sparkles className="w-4 h-4" />
          </button>
        )}

        {/* Browser & Tabs Hub Button */}
        {onOpenBrowserTabs && (
          <button
            id="btn-deck-browser-tabs"
            onClick={onOpenBrowserTabs}
            className="p-2 sm:p-2.5 rounded-full bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-300 hover:text-indigo-200 border border-indigo-500/30 transition-all"
            title="Open Tab Manager Plus & Built-in AI Browser Agent"
          >
            <Globe className="w-4 h-4" />
          </button>
        )}

        {/* Windows Hub Button */}
        <button
          id="btn-deck-windows"
          onClick={onOpenWindowsDeck}
          className="p-2 sm:p-2.5 rounded-full bg-white/5 hover:bg-white/15 text-white/80 hover:text-white transition-all"
          title="Open Windows Control Hub"
        >
          <Sliders className="w-4 h-4" />
        </button>
      </div>
    </footer>
  );
};

