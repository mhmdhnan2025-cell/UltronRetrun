// src/services/voiceSessionManager.ts
// Central authoritative VoiceSessionManager.
// Single source of truth for Gemini Live session, microphone stream,
// AudioPlaybackManager, turn lifecycle, VAD state, and transcriptions.

import { GeminiLiveClient, LiveClientCallbacks } from './liveClient';
import { audioPlaybackManager, AudioPlaybackManager } from './audioPlaybackManager';
import { AssistantEmotion, AssistantState, ToolExecutionEvent, InterruptionMode } from '../types';

export interface VoiceSessionCallbacks {
  onStateChange: (state: AssistantState) => void;
  onEmotionChange: (emotion: AssistantEmotion) => void;
  onTranscriptChunk: (text: string, role: 'model' | 'user') => void;
  onTurnComplete?: () => void;
  onInterrupted?: (source: string) => void;
  onToolEvent: (event: ToolExecutionEvent) => void;
  onError: (error: string) => void;
  onConnected: () => void;
  onDisconnected: () => void;
  onScreenShareChange?: (active: boolean) => void;
}

export class VoiceSessionManager {
  private static instance: VoiceSessionManager | null = null;

  public liveClient: GeminiLiveClient;
  public playbackManager: AudioPlaybackManager;

  private interruptionMode: InterruptionMode = 'normal';
  private callbacks: VoiceSessionCallbacks | null = null;
  private currentTurnId: number = 0;
  private isMicActive: boolean = false;
  private voiceName: string = 'Kore';
  private assistantState: AssistantState = 'READY';

  private pendingTextTurns: string[] = [];
  private isConnecting: boolean = false;

  private constructor() {
    this.playbackManager = audioPlaybackManager;

    const liveCallbacks: LiveClientCallbacks = {
      onStateChange: (state) => {
        if (state === 'SPEAKING') {
          if (this.playbackManager.isPlaying()) {
            this.setAssistantState('SPEAKING');
          }
          return;
        }
        if (this.playbackManager.isPlaying()) {
          return;
        }
        this.setAssistantState(state);
      },
      onEmotionChange: (emotion) => {
        this.callbacks?.onEmotionChange(emotion);
      },
      onTranscriptChunk: (text, role) => {
        this.callbacks?.onTranscriptChunk(text, role);
      },
      onTurnComplete: () => {
        this.callbacks?.onTurnComplete?.();
      },
      onInterrupted: (source) => {
        this.handleLiveInterruption(source || 'server');
      },
      onToolEvent: (event) => {
        this.callbacks?.onToolEvent(event);
      },
      onError: (err) => {
        this.callbacks?.onError(err);
      },
      onConnected: () => {
        this.isConnecting = false;
        this.isMicActive = true;
        this.callbacks?.onConnected();
        this.flushPendingTextTurns();
      },
      onDisconnected: () => {
        this.isConnecting = false;
        this.isMicActive = false;
        this.callbacks?.onDisconnected();
      },
      onScreenShareChange: (active) => {
        this.callbacks?.onScreenShareChange?.(active);
      },
    };

    this.liveClient = new GeminiLiveClient(liveCallbacks);

    this.playbackManager.onPlaybackStart(() => {
      this.setAssistantState('SPEAKING');
    });

    this.playbackManager.onPlaybackEnd(() => {
      if (this.assistantState === 'SPEAKING') {
        const nextState: AssistantState = this.isMicActive ? 'LISTENING' : 'READY';
        this.setAssistantState(nextState);
      }
    });

    this.playbackManager.onInterrupted((source) => {
      this.callbacks?.onInterrupted?.(source);
    });

    // Default to Native Gemini Live ('normal') for instant, chill, natural voice flow
    try {
      if (typeof window !== 'undefined') {
        const saved = localStorage.getItem('myra_interruption_mode');
        if (saved && ['normal', 'strict', 'wake_word_only', 'presentation'].includes(saved)) {
          this.interruptionMode = saved as InterruptionMode;
        } else {
          this.interruptionMode = 'normal';
          localStorage.setItem('myra_interruption_mode', 'normal');
        }
      }
    } catch {
      this.interruptionMode = 'normal';
    }

    this.liveClient.audioManager.setInterruptionMode(this.interruptionMode);
  }

  public static getInstance(): VoiceSessionManager {
    if (!VoiceSessionManager.instance) {
      VoiceSessionManager.instance = new VoiceSessionManager();
    }
    return VoiceSessionManager.instance;
  }

  public registerCallbacks(callbacks: VoiceSessionCallbacks): void {
    this.callbacks = callbacks;
  }

  private setAssistantState(state: AssistantState): void {
    this.assistantState = state;
    this.callbacks?.onStateChange(state);
  }

  public getState(): AssistantState {
    return this.assistantState;
  }

  public isConnected(): boolean {
    return this.liveClient.connected;
  }

  public isSpeaking(): boolean {
    return this.playbackManager.isPlaying() || this.assistantState === 'SPEAKING';
  }

  public getVoiceName(): string {
    return this.voiceName;
  }

  public setVoiceName(name: string): void {
    this.voiceName = name;
  }

  public getInterruptionMode(): InterruptionMode {
    return this.interruptionMode;
  }

  public setInterruptionMode(mode: InterruptionMode): void {
    this.interruptionMode = mode;
    this.liveClient.audioManager.setInterruptionMode(mode);
    try {
      if (typeof window !== 'undefined') {
        localStorage.setItem('myra_interruption_mode', mode);
      }
    } catch {}
    console.log(`[VOICE_SESSION] Interruption mode updated to: ${mode}`);
  }

  public interrupt(source: string = 'manual'): void {
    const isExplicitManual =
      source.includes('manual') ||
      source.includes('Stop') ||
      source.includes('button') ||
      source.includes('shortcut') ||
      source.includes('new chat') ||
      source.includes('conversation switched') ||
      source.includes('new user text input') ||
      source.includes('read aloud');

    if (this.interruptionMode === 'presentation' && !isExplicitManual) {
      return;
    }

    if (this.interruptionMode === 'wake_word_only') {
      const isWakeWord = source.includes('wake_word');
      if (!isExplicitManual && !isWakeWord) {
        return;
      }
    }

    if (this.interruptionMode === 'strict' && !isExplicitManual) {
      const isGenuineVad = source.includes('genuine') || source.includes('speech') || source.includes('vad');
      const isServerVad = source.includes('Gemini') || source.includes('server');

      if (isServerVad && !this.liveClient.audioManager.hasRecentGenuineSpeech(1400)) {
        return;
      }
      if (!isServerVad && !isGenuineVad) {
        return;
      }
    }

    this.playbackManager.interrupt(source);

    if (this.liveClient.connected && isExplicitManual) {
      this.liveClient.sendSafe({ type: 'interrupt' });
    }

    this.callbacks?.onInterrupted?.(source);
    const nextState: AssistantState = this.isMicActive ? 'LISTENING' : 'READY';
    this.setAssistantState(nextState);
  }

  private handleLiveInterruption(source: 'server' | 'user_vad'): void {
    if (this.interruptionMode === 'presentation' || this.interruptionMode === 'wake_word_only') {
      return;
    }
    if (this.interruptionMode === 'strict' && source === 'server') {
      if (!this.liveClient.audioManager.hasRecentGenuineSpeech(1400)) {
        return;
      }
    }

    this.playbackManager.interrupt(source === 'user_vad' ? 'user barge-in' : 'server barge-in');
    this.callbacks?.onInterrupted?.(source);
    const nextState: AssistantState = this.isMicActive ? 'LISTENING' : 'READY';
    this.setAssistantState(nextState);
  }

  public emergencyStop(): void {
    console.log('[VOICE_SESSION] Executing Emergency Stop without context destruction');
    this.playbackManager.emergencyStop();
    this.liveClient.audioManager.emergencyStop();
    if (this.liveClient.connected) {
      this.liveClient.sendSafe({ type: 'interrupt' });
    }
    this.setAssistantState('READY');
    this.callbacks?.onInterrupted?.('Emergency Stop');
  }

  public async sendTextMessage(text: string): Promise<void> {
    if (!text || !text.trim()) return;
    const cleanText = text.trim();

    await this.playbackManager.unlockAudioContext();
    this.currentTurnId++;

    if (this.liveClient.connected) {
      this.setAssistantState('UNDERSTANDING');
      this.liveClient.sendTextMessage(cleanText);
    } else {
      console.log('[VOICE_SESSION] Live session not yet active. Connecting to dispatch text turn...');
      this.pendingTextTurns.push(cleanText);
      this.setAssistantState('UNDERSTANDING');
      await this.connectSession(this.voiceName);
    }
  }

  private flushPendingTextTurns(): void {
    while (this.pendingTextTurns.length > 0 && this.liveClient.connected) {
      const text = this.pendingTextTurns.shift();
      if (text) {
        console.log(`[VOICE_SESSION] Flushing queued text turn: "${text.slice(0, 40)}..."`);
        this.setAssistantState('UNDERSTANDING');
        this.liveClient.sendTextMessage(text);
      }
    }
  }

  public async connectSession(voiceName: string = this.voiceName): Promise<void> {
    if (this.isConnecting || this.liveClient.connected) return;
    this.isConnecting = true;
    this.voiceName = voiceName;
    await this.playbackManager.unlockAudioContext();
    await this.liveClient.connect(voiceName);
  }

  public disconnectSession(): void {
    this.isConnecting = false;
    this.isMicActive = false;
    this.playbackManager.stop();
    this.liveClient.disconnect();
    this.setAssistantState('READY');
  }

  public setMicrophoneActive(active: boolean): void {
    this.isMicActive = active;
    if (active) {
      if (this.assistantState === 'READY') {
        this.setAssistantState('LISTENING');
      }
    } else {
      if (this.assistantState === 'LISTENING') {
        this.setAssistantState('READY');
      }
    }
  }

  public isMicrophoneActive(): boolean {
    return this.isMicActive;
  }

  public setMute(muted: boolean): void {
    this.liveClient.audioManager.setMute(muted);
  }

  public async toggleScreenAwareness(options?: { sourceId?: string; sourceName?: string }): Promise<boolean> {
    return this.liveClient.toggleScreenAwareness(options);
  }

  public stopScreenAwareness(): void {
    this.liveClient.stopScreenAwareness();
  }

  public get isScreenAwarenessActive(): boolean {
    return this.liveClient.isScreenAwarenessActive;
  }

  public get screenStream(): MediaStream | null {
    return this.liveClient.screenStream;
  }

  public getDiagnostics(): Record<string, any> {
    return {
      connected: this.liveClient.connected,
      assistantState: this.assistantState,
      interruptionMode: this.interruptionMode,
      voiceName: this.voiceName,
      isMicActive: this.isMicActive,
      currentTurnId: this.currentTurnId,
      playback: this.playbackManager.getDiagnostics(),
      audioProcessing: this.liveClient.audioManager.getProcessingConfig(),
    };
  }
}

export const voiceSessionManager = VoiceSessionManager.getInstance();
