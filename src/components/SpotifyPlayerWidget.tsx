import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Play,
  Pause,
  SkipForward,
  SkipBack,
  Volume2,
  VolumeX,
  ExternalLink,
  X,
  Music,
  Maximize2,
  Minimize2,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import {
  spotifyPlayerManager,
  SpotifyPlayerState,
} from '../services/spotifyPlayerState';
import { openInSpotifyApp } from '../services/spotifyClient';

interface SpotifyPlayerWidgetProps {
  onOpenPlugins?: () => void;
}

export const SpotifyPlayerWidget: React.FC<SpotifyPlayerWidgetProps> = ({
  onOpenPlugins,
}) => {
  const [playerState, setPlayerState] = useState<SpotifyPlayerState>(
    spotifyPlayerManager.getState()
  );
  const [showVolumeSlider, setShowVolumeSlider] = useState(false);

  useEffect(() => {
    const unsubscribe = spotifyPlayerManager.subscribe((state) => {
      setPlayerState(state);
    });
    return () => unsubscribe();
  }, []);

  if (!playerState.isVisible || !playerState.currentTrack) {
    return null;
  }

  const track = playerState.currentTrack;
  const isEmbed = playerState.isEmbedOpen;

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  return (
    <>
      {/* 1. Main Floating Music Bar (Docked near bottom right) */}
      <motion.div
        initial={{ y: 80, opacity: 0, scale: 0.95 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        exit={{ y: 80, opacity: 0, scale: 0.95 }}
        transition={{ type: 'spring', damping: 25, stiffness: 280 }}
        className="fixed bottom-24 right-5 sm:right-8 z-40 max-w-sm sm:max-w-md w-[calc(100vw-2.5rem)] rounded-2xl bg-[#0c1017]/90 backdrop-blur-xl border border-emerald-500/35 shadow-2xl shadow-black/80 p-3 text-white select-none pointer-events-auto"
      >
        <div className="flex items-center gap-3">
          {/* Album Art with Equalizer Ring */}
          <div className="relative flex-shrink-0 group">
            {track.albumArt ? (
              <img
                src={track.albumArt}
                alt={track.name}
                className={`w-12 h-12 rounded-xl object-cover border border-emerald-500/40 shadow-md ${
                  playerState.isPlaying ? 'ring-2 ring-emerald-400/50' : ''
                }`}
              />
            ) : (
              <div className="w-12 h-12 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
                <Music className="w-6 h-6" />
              </div>
            )}

            {/* Pulsing Green Indicator */}
            {playerState.isPlaying && (
              <span className="absolute -top-1 -right-1 flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500" />
              </span>
            )}
          </div>

          {/* Track Details & Device Status */}
          <div className="flex-1 min-w-0 pr-1">
            <div className="flex items-center gap-1.5 overflow-hidden">
              <h4 className="text-xs sm:text-sm font-bold text-white truncate tracking-wide">
                {track.name}
              </h4>
            </div>

            <p className="text-[11px] text-white/60 truncate mt-0.5">
              {track.artist}
            </p>

            {/* Device / Status Pill */}
            <div className="flex items-center gap-1.5 mt-1 text-[10px]">
              {playerState.activeDevice ? (
                <span className="flex items-center gap-1 text-emerald-400 font-medium">
                  <Smartphone className="w-2.5 h-2.5" />
                  <span className="truncate max-w-[130px]">
                    {playerState.activeDevice.name}
                  </span>
                </span>
              ) : playerState.isConnected ? (
                <span className="flex items-center gap-1 text-emerald-300 font-medium">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  <span>Spotify Active</span>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={onOpenPlugins}
                  className="flex items-center gap-1 text-emerald-300 hover:text-emerald-200 underline font-medium cursor-pointer"
                >
                  <Sparkles className="w-2.5 h-2.5" />
                  <span>Connect Your Account</span>
                </button>
              )}

              {/* Progress time if preview is playing */}
              {track.previewUrl && (
                <span className="text-white/40 font-mono ml-auto text-[9px]">
                  {formatTime(playerState.currentTime)} / {formatTime(playerState.duration)}
                </span>
              )}
            </div>
          </div>

          {/* Controls Bar */}
          <div className="flex items-center gap-1 flex-shrink-0">
            {/* Previous */}
            <button
              type="button"
              onClick={() => spotifyPlayerManager.previous()}
              className="p-1.5 rounded-lg hover:bg-white/10 text-white/70 hover:text-white transition-colors cursor-pointer"
              title="Previous song"
            >
              <SkipBack className="w-4 h-4" />
            </button>

            {/* Play/Pause */}
            <button
              type="button"
              onClick={() => spotifyPlayerManager.togglePlay()}
              className="p-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-bold shadow-md shadow-emerald-500/30 transition-transform active:scale-95 cursor-pointer"
              title={playerState.isPlaying ? 'Pause' : 'Play'}
            >
              {playerState.isPlaying ? (
                <Pause className="w-4 h-4 fill-black" />
              ) : (
                <Play className="w-4 h-4 fill-black translate-x-0.5" />
              )}
            </button>

            {/* Next */}
            <button
              type="button"
              onClick={() => spotifyPlayerManager.next()}
              className="p-1.5 rounded-lg hover:bg-white/10 text-white/70 hover:text-white transition-colors cursor-pointer"
              title="Next song"
            >
              <SkipForward className="w-4 h-4" />
            </button>

            {/* Embed Player Toggle */}
            <button
              type="button"
              onClick={() => spotifyPlayerManager.toggleEmbed()}
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                playerState.isEmbedOpen
                  ? 'bg-emerald-500/30 text-emerald-300'
                  : 'hover:bg-white/10 text-white/70 hover:text-white'
              }`}
              title="Open Spotify Web Player"
            >
              {playerState.isEmbedOpen ? (
                <Minimize2 className="w-4 h-4" />
              ) : (
                <Maximize2 className="w-4 h-4" />
              )}
            </button>

            {/* Launch Native App / Web */}
            <button
              type="button"
              onClick={() => openInSpotifyApp(track.spotifyUri)}
              className="p-1.5 rounded-lg hover:bg-white/10 text-white/70 hover:text-white transition-colors cursor-pointer"
              title="Open in Spotify App"
            >
              <ExternalLink className="w-4 h-4" />
            </button>

            {/* Close */}
            <button
              type="button"
              onClick={() => spotifyPlayerManager.closePlayer()}
              className="p-1.5 rounded-lg hover:bg-white/10 text-white/40 hover:text-white transition-colors cursor-pointer"
              title="Dismiss Player"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Progress bar line */}
        {track.previewUrl && playerState.duration > 0 && (
          <div className="w-full bg-white/10 h-1 rounded-full mt-2 overflow-hidden">
            <div
              className="bg-gradient-to-r from-emerald-500 to-cyan-400 h-full rounded-full transition-all duration-300"
              style={{
                width: `${(playerState.currentTime / playerState.duration) * 100}%`,
              }}
            />
          </div>
        )}
      </motion.div>

      {/* 2. Spotify Official Embed Modal (Opens when user clicks expand or wants full song player) */}
      <AnimatePresence>
        {isEmbed && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            className="fixed bottom-40 right-5 sm:right-8 z-50 w-full max-w-sm sm:max-w-md bg-[#121620] border border-emerald-500/40 rounded-3xl shadow-2xl p-3.5 backdrop-blur-2xl text-white"
          >
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/10">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                <span className="text-xs font-bold text-white tracking-wide">
                  Official Spotify Web Player
                </span>
              </div>
              <button
                type="button"
                onClick={() => spotifyPlayerManager.setEmbedOpen(false)}
                className="p-1 rounded-lg hover:bg-white/10 text-white/60 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Embedded Spotify Iframe */}
            <div className="rounded-2xl overflow-hidden border border-white/10 bg-black/40">
              <iframe
                title="Spotify Embed Player"
                src={`https://open.spotify.com/embed/track/${track.id}?utm_source=generator&theme=0`}
                width="100%"
                height="152"
                frameBorder="0"
                allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                loading="lazy"
                className="rounded-2xl"
              />
            </div>

            <div className="flex items-center justify-between pt-2.5 text-[11px] text-white/60">
              <span>Full track playback via Spotify</span>
              <button
                type="button"
                onClick={() => openInSpotifyApp(track.spotifyUri)}
                className="text-emerald-400 hover:text-emerald-300 font-medium flex items-center gap-1"
              >
                <span>Launch App</span>
                <ExternalLink className="w-3 h-3" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
