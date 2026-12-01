// src/services/audioOutputManager.ts
// Re-exports and wraps audioPlaybackManager for complete backwards compatibility.
// Directs all playback requests, output device selection, and mode coordination to the centralized AudioPlaybackManager.

import {
  audioPlaybackManager,
  AudioOutputDevice,
  AudioDeviceType,
  AudioMode,
  AudioSource,
  DeviceChangeListener,
} from './audioPlaybackManager';

export type { AudioOutputDevice, AudioDeviceType, AudioMode, AudioSource, DeviceChangeListener };

export const audioOutputManager = audioPlaybackManager;
export { audioPlaybackManager };
