// src/services/spotifyPlayerState.ts
// Authoritative client-side Spotify Media Player state and audio controller.
// Powers instant in-app playback, audio previews, embedded Spotify Web Player iframe,
// and hardware Spotify Connect remote sync.

import {
  SpotifyTrackItem,
  SpotifyUserProfile,
  SpotifyDeviceItem,
  getSpotifySession,
  playSpotifyTrack,
  pauseSpotifyPlayback,
  nextSpotifyTrack,
  previousSpotifyTrack,
} from './spotifyClient';
import { toastManager } from './toastService';
import { globalTaskManager } from './taskManager';

export interface SpotifyPlayerState {
  currentTrack: SpotifyTrackItem | null;
  queue: SpotifyTrackItem[];
  isPlaying: boolean;
  volume: number; // 0 - 100
  isMuted: boolean;
  playedDirectly: boolean;
  activeDevice: SpotifyDeviceItem | null;
  isEmbedOpen: boolean;
  currentTime: number;
  duration: number;
  userProfile: SpotifyUserProfile | null;
  isConnected: boolean;
  isVisible: boolean;
}

type StateListener = (state: SpotifyPlayerState) => void;

class SpotifyPlayerStateManager {
  private static instance: SpotifyPlayerStateManager | null = null;

  private state: SpotifyPlayerState = {
    currentTrack: null,
    queue: [],
    isPlaying: false,
    volume: 80,
    isMuted: false,
    playedDirectly: false,
    activeDevice: null,
    isEmbedOpen: false,
    currentTime: 0,
    duration: 30,
    userProfile: null,
    isConnected: false,
    isVisible: false,
  };

  private listeners: Set<StateListener> = new Set();
  private audio: HTMLAudioElement | null = null;
  private timeUpdateInterval: any = null;

  private constructor() {
    this.initAudio();
    this.refreshSession();
  }

  public static getInstance(): SpotifyPlayerStateManager {
    if (!SpotifyPlayerStateManager.instance) {
      SpotifyPlayerStateManager.instance = new SpotifyPlayerStateManager();
    }
    return SpotifyPlayerStateManager.instance;
  }

  private initAudio() {
    if (typeof window === 'undefined') return;

    this.audio = new Audio();
    this.audio.preload = 'auto';

    this.audio.addEventListener('timeupdate', () => {
      if (this.audio) {
        this.state.currentTime = Math.floor(this.audio.currentTime);
        this.state.duration = Math.floor(this.audio.duration || 30);
        this.emit();
      }
    });

    this.audio.addEventListener('play', () => {
      this.state.isPlaying = true;
      this.emit();
    });

    this.audio.addEventListener('pause', () => {
      this.state.isPlaying = false;
      this.emit();
    });

    this.audio.addEventListener('ended', () => {
      this.state.isPlaying = false;
      this.state.currentTime = 0;
      this.emit();
      // Auto-advance to next in queue if available
      this.next();
    });
  }

  public async refreshSession(): Promise<void> {
    try {
      const session = await getSpotifySession();
      this.state.isConnected = session.isConnected;
      this.state.userProfile = session.userProfile || null;
      if (session.devices && session.devices.length > 0) {
        this.state.activeDevice =
          session.devices.find((d) => d.is_active) || session.devices[0];
      }
      this.emit();
    } catch (e) {
      console.warn('[SPOTIFY_STATE_SESSION_WARN]', e);
    }
  }

  public getState(): SpotifyPlayerState {
    return { ...this.state };
  }

  public subscribe(listener: StateListener): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    const copy = this.getState();
    this.listeners.forEach((l) => {
      try {
        l(copy);
      } catch (err) {
        console.error('[SPOTIFY_STATE_LISTENER_ERR]', err);
      }
    });
  }

  /**
   * Main entrypoint to play a track immediately when user or Ultron requests it
   */
  public async playTrack(
    track: SpotifyTrackItem,
    queue: SpotifyTrackItem[] = [],
    playedDirectly: boolean = false
  ): Promise<void> {
    console.log('[SPOTIFY_PLAYER] Playing track:', track.name, 'by', track.artist);

    this.state.currentTrack = track;
    this.state.queue = queue.length > 0 ? queue : [track];
    this.state.playedDirectly = playedDirectly;
    this.state.isVisible = true;
    this.state.isPlaying = true;
    this.state.currentTime = 0;

    // 1. Audio Preview Playback via HTML5 Audio
    if (this.audio) {
      try {
        if (track.previewUrl) {
          this.audio.src = track.previewUrl;
          this.audio.volume = this.state.isMuted ? 0 : this.state.volume / 100;
          const playPromise = this.audio.play();
          if (playPromise !== undefined) {
            playPromise.catch((err) => {
              console.warn('[SPOTIFY_AUDIO_PREVIEW_AUTOPLAY]', err);
            });
          }
        } else {
          // If track does not have a 30s preview URL, stop local audio
          this.audio.pause();
          this.audio.src = '';
        }
      } catch (err) {
        console.warn('[SPOTIFY_AUDIO_INIT_ERR]', err);
      }
    }

    // 2. If user is connected to real Spotify Connect device, trigger remote play
    if (this.state.isConnected && track.spotifyUri) {
      try {
        const res = await playSpotifyTrack(track.spotifyUri, this.state.activeDevice?.id);
        if (res.success && res.playedOnDevice) {
          this.state.playedDirectly = true;
        }
      } catch (e) {
        console.warn('[SPOTIFY_REMOTE_PLAY_ERR]', e);
      }
    }

    // 3. Update global notifications & assistant task deck
    toastManager.show({
      title: 'Spotify Playing 🎵',
      message: `"${track.name}" by ${track.artist}`,
      type: 'success',
    });

    globalTaskManager.setTask(
      {
        id: `spotify_${track.id}`,
        type: 'tool',
        title: `Spotify: ${track.name} - ${track.artist}`,
        status: 'running',
        updatedAt: Date.now(),
      },
      12000
    );

    this.emit();
  }

  public async pause(): Promise<void> {
    if (this.audio && !this.audio.paused) {
      this.audio.pause();
    }
    this.state.isPlaying = false;

    if (this.state.isConnected) {
      try {
        await pauseSpotifyPlayback();
      } catch {}
    }

    toastManager.show({
      title: 'Spotify Paused ⏸',
      message: `"${this.state.currentTrack?.name || 'Track'}" paused`,
      type: 'info',
    });

    this.emit();
  }

  public async resume(): Promise<void> {
    if (this.audio && this.state.currentTrack?.previewUrl) {
      try {
        await this.audio.play();
      } catch {}
    }
    this.state.isPlaying = true;

    if (this.state.isConnected && this.state.currentTrack) {
      try {
        await playSpotifyTrack(
          this.state.currentTrack.spotifyUri,
          this.state.activeDevice?.id
        );
      } catch {}
    }

    this.emit();
  }

  public togglePlay(): void {
    if (this.state.isPlaying) {
      this.pause();
    } else {
      this.resume();
    }
  }

  public async next(): Promise<void> {
    const queue = this.state.queue;
    if (queue.length > 1 && this.state.currentTrack) {
      const currentIndex = queue.findIndex((t) => t.id === this.state.currentTrack?.id);
      const nextIndex = (currentIndex + 1) % queue.length;
      const nextTrack = queue[nextIndex];
      if (nextTrack) {
        await this.playTrack(nextTrack, queue, this.state.playedDirectly);
        return;
      }
    }

    if (this.state.isConnected) {
      try {
        await nextSpotifyTrack();
      } catch {}
    }
  }

  public async previous(): Promise<void> {
    const queue = this.state.queue;
    if (queue.length > 1 && this.state.currentTrack) {
      const currentIndex = queue.findIndex((t) => t.id === this.state.currentTrack?.id);
      const prevIndex = (currentIndex - 1 + queue.length) % queue.length;
      const prevTrack = queue[prevIndex];
      if (prevTrack) {
        await this.playTrack(prevTrack, queue, this.state.playedDirectly);
        return;
      }
    }

    if (this.state.isConnected) {
      try {
        await previousSpotifyTrack();
      } catch {}
    }
  }

  public setVolume(vol: number): void {
    const bounded = Math.max(0, Math.min(100, vol));
    this.state.volume = bounded;
    if (this.audio) {
      this.audio.volume = this.state.isMuted ? 0 : bounded / 100;
    }
    this.emit();
  }

  public toggleMute(): void {
    this.state.isMuted = !this.state.isMuted;
    if (this.audio) {
      this.audio.volume = this.state.isMuted ? 0 : this.state.volume / 100;
    }
    this.emit();
  }

  public toggleEmbed(): void {
    this.state.isEmbedOpen = !this.state.isEmbedOpen;
    this.emit();
  }

  public setEmbedOpen(open: boolean): void {
    this.state.isEmbedOpen = open;
    this.emit();
  }

  public closePlayer(): void {
    if (this.audio) {
      this.audio.pause();
    }
    this.state.isPlaying = false;
    this.state.isVisible = false;
    this.state.isEmbedOpen = false;
    this.emit();
  }
}

export const spotifyPlayerManager = SpotifyPlayerStateManager.getInstance();
