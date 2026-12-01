import React, { useMemo } from 'react';
import { Play, Square, Volume2 } from 'lucide-react';

interface MessageWaveformProps {
  messageId: string;
  text: string;
  isUser: boolean;
  isPlaying: boolean;
  onPlay?: () => void;
  onStop?: () => void;
}

const HEIGHT_CLASSES = [
  'h-1',
  'h-1.5',
  'h-2',
  'h-2.5',
  'h-3',
  'h-3.5',
  'h-4',
  'h-3.5',
  'h-2.5',
  'h-2',
  'h-1.5',
];

const DELAY_CLASSES = [
  'delay-0',
  'delay-75',
  'delay-100',
  'delay-150',
  'delay-200',
  'delay-300',
  'delay-500',
  'delay-700',
];

export const MessageWaveform: React.FC<MessageWaveformProps> = ({
  messageId,
  text,
  isUser,
  isPlaying,
  onPlay,
  onStop,
}) => {
  // Deterministically generate a realistic speech waveform envelope for this message
  const bars = useMemo(() => {
    let hash = 0;
    const str = `${messageId}_${text || ''}`;
    for (let i = 0; i < str.length; i++) {
      hash = (hash << 5) - hash + str.charCodeAt(i);
      hash |= 0;
    }

    const barCount = 24;
    const result: Array<{ heightClass: string; delayClass: string }> = [];

    for (let i = 0; i < barCount; i++) {
      // Natural speech envelope: taper off slightly at boundaries, richer in middle
      const normalizedPos = i / (barCount - 1);
      const envelope = Math.sin(normalizedPos * Math.PI); // 0 at edges, 1 in middle

      const seed = Math.abs(Math.sin(hash + i * 13.37) * 10000);
      const rawLevel = (seed % HEIGHT_CLASSES.length);
      const scaledLevel = Math.min(
        HEIGHT_CLASSES.length - 1,
        Math.max(0, Math.round(rawLevel * (0.4 + 0.6 * envelope)))
      );

      const heightClass = HEIGHT_CLASSES[scaledLevel];
      const delayClass = DELAY_CLASSES[i % DELAY_CLASSES.length];
      result.push({ heightClass, delayClass });
    }

    return result;
  }, [messageId, text]);

  const handleTogglePlay = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isPlaying) {
      onStop?.();
    } else {
      onPlay?.();
    }
  };

  return (
    <div
      id={`audio-waveform-${messageId}`}
      className="mt-2.5 pt-2 border-t border-white/[0.08] flex items-center justify-between gap-2.5 w-full select-none"
      aria-label="Audio output visualization"
    >
      {/* Mini Play / Replay or Stop Button */}
      <button
        id={`btn-toggle-audio-${messageId}`}
        onClick={handleTogglePlay}
        className={`flex items-center gap-1 px-1.5 py-0.5 rounded-md border transition-all text-[10px] font-mono flex-shrink-0 cursor-pointer ${
          isPlaying
            ? 'bg-[#FF4E00]/15 hover:bg-[#FF4E00]/25 border-[#FF4E00]/30 text-[#FF4E00] shadow-[0_0_8px_rgba(255,78,0,0.25)]'
            : isUser
            ? 'bg-cyan-500/10 hover:bg-cyan-500/20 border-cyan-500/25 text-cyan-200 hover:text-cyan-100'
            : 'bg-white/[0.05] hover:bg-white/[0.12] border-white/10 text-white/70 hover:text-white'
        }`}
        title={isPlaying ? 'Stop audio' : 'Replay audio output'}
      >
        {isPlaying ? (
          <>
            <Square className="w-2.5 h-2.5 text-[#FF4E00] fill-[#FF4E00]" />
            <span className="font-semibold">Stop</span>
          </>
        ) : (
          <>
            <Play className={`w-2.5 h-2.5 ${isUser ? 'text-cyan-300 fill-cyan-300/60' : 'text-white/80 fill-white/60'}`} />
            <span>Play</span>
          </>
        )}
      </button>

      {/* Non-intrusive Center Waveform Bars */}
      <div
        className="flex items-end gap-[2px] sm:gap-[2.5px] flex-1 min-w-0 h-4 px-1 overflow-hidden cursor-pointer group/wave"
        onClick={handleTogglePlay}
        title={isPlaying ? 'Playing audio output' : 'Audio output recorded. Click to replay.'}
      >
        {bars.map((bar, idx) => (
          <span
            key={idx}
            className={`w-[2px] sm:w-[2.5px] rounded-full transition-all duration-150 flex-shrink-0 ${bar.heightClass} ${
              isPlaying
                ? `bg-gradient-to-t from-[#FF4E00] to-[#C850C0] animate-waveform-bar ${bar.delayClass} shadow-[0_0_6px_rgba(255,78,0,0.5)]`
                : isUser
                ? 'bg-cyan-400/40 group-hover/wave:bg-cyan-300/80'
                : 'bg-white/25 group-hover/wave:bg-[#FF4E00]/70'
            }`}
          />
        ))}
      </div>

      {/* Audio Output Status Tag */}
      <div className="flex items-center gap-1 flex-shrink-0 text-[10px] font-mono whitespace-nowrap">
        <Volume2
          className={`w-3 h-3 ${
            isPlaying ? 'text-[#FF4E00] animate-pulse' : isUser ? 'text-cyan-400/60' : 'text-white/40'
          }`}
        />
        <span
          className={
            isPlaying
              ? 'text-[#FF4E00] font-medium'
              : isUser
              ? 'text-cyan-300/60'
              : 'text-white/40'
          }
        >
          {isPlaying ? 'Playing' : 'Audio Output'}
        </span>
      </div>
    </div>
  );
};
