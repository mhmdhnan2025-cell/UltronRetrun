import { LiveAudioManager } from "./audioManager";
import { ScreenCaptureService } from "./screenCapture";
import { handleClientAction } from "./clientTools";
import { AssistantEmotion, AssistantState, ToolExecutionEvent } from "../types";

export interface LiveClientCallbacks {
  onStateChange: (state: AssistantState) => void;
  onEmotionChange: (emotion: AssistantEmotion) => void;
  onTranscriptChunk: (text: string, role: 'model' | 'user') => void;
  onTurnComplete?: () => void;
  onInterrupted?: (source?: 'server' | 'user_vad') => void;
  onToolEvent: (event: ToolExecutionEvent) => void;
  onError: (error: string) => void;
  onConnected: () => void;
  onDisconnected: () => void;
  onScreenShareChange?: (active: boolean) => void;
}

export class GeminiLiveClient {
  private ws: WebSocket | null = null;
  public audioManager: LiveAudioManager;
  public screenCapture: ScreenCaptureService;
  private callbacks: LiveClientCallbacks;
  private isRunning: boolean = false;
  private voiceName: string = "Kore";
  private currentState: AssistantState = 'READY';
  private speakingTimeout: any = null;
  private reconnectAttempts: number = 0;
  private reconnectTimer: any = null;

  constructor(callbacks: LiveClientCallbacks) {
    this.callbacks = callbacks;
    this.audioManager = new LiveAudioManager();
    this.screenCapture = new ScreenCaptureService();
  }

  async connect(voice: string = "Kore"): Promise<void> {
    if (this.isRunning) {
      this.disconnect();
    }

    this.voiceName = voice;
    this.isRunning = true;
    this.setState('READY');

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/live?voice=${encodeURIComponent(voice)}`;

    try {
      this.ws = new WebSocket(wsUrl);

      this.ws.onopen = async () => {
        console.log('[LIVE_CLIENT] WebSocket connected to server.');
        this.callbacks.onConnected();

        try {
          await this.audioManager.startRecording(
            (base64Pcm) => {
              this.sendSafe({ type: 'audio', audio: base64Pcm });
            },
            () => {
              this.handleUserInterruption();
            }
          );
          this.setState('LISTENING');
        } catch (micErr: any) {
          console.warn('[LIVE_CLIENT] Microphone initialization note:', micErr);
          this.callbacks.onError(micErr?.message || 'Microphone access could not be initialized.');
          this.setState('READY');
        }
      };

      this.ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);

          if (msg.type === 'session_ready') {
            this.reconnectAttempts = 0;
            if (!this.audioManager.isPlaying()) {
              this.setState('LISTENING');
            }
          } else if (msg.type === 'session_reconnecting') {
            console.log('[LIVE_CLIENT] Live session renewal in progress...');
          } else if (msg.type === 'session_reconnected') {
            console.log('[LIVE_CLIENT] Live session seamlessly reconnected.');
            this.reconnectAttempts = 0;
            if (!this.audioManager.isPlaying()) {
              this.setState('LISTENING');
            }
          } else if (msg.type === 'audio_chunk' && msg.audio) {
            this.audioManager.playPcmChunk(msg.audio);
          } else if (msg.type === 'transcript_chunk' && msg.text) {
            this.callbacks.onTranscriptChunk(msg.text, msg.role || 'model');
          } else if (msg.type === 'turn_complete') {
            this.callbacks.onTurnComplete?.();
          } else if (msg.type === 'emotion_update' && msg.emotion) {
            this.callbacks.onEmotionChange(msg.emotion as AssistantEmotion);
          } else if (msg.type === 'interrupted') {
            console.log('[LIVE_CLIENT] Barge-in signal from Gemini Live.');
            clearTimeout(this.speakingTimeout);
            this.callbacks.onInterrupted?.('server');
          } else if (msg.type === 'tool_executing') {
            this.setState('EXECUTING');
            if (msg.name === 'set_emotion' && msg.args?.emotion) {
              this.callbacks.onEmotionChange(msg.args.emotion as AssistantEmotion);
            }
            this.callbacks.onToolEvent({
              id: msg.id,
              name: msg.name,
              args: msg.args,
              status: 'running',
              timestamp: Date.now(),
            });
          } else if (msg.type === 'client_action') {
            handleClientAction(msg.action);
          } else if (msg.type === 'tool_completed') {
            this.callbacks.onToolEvent({
              id: msg.id,
              name: msg.name,
              args: {},
              status: msg.result?.success ? 'success' : 'error',
              result: msg.result,
              timestamp: Date.now(),
            });
            setTimeout(() => {
              if (this.currentState === 'EXECUTING') {
                if (this.audioManager.isPlaying()) {
                  this.setState('SPEAKING');
                } else {
                  this.setState('LISTENING');
                }
              }
            }, 250);
          } else if (msg.type === 'error') {
            this.callbacks.onError(msg.message);
            this.setState('ERROR');
          }
        } catch (e) {
          console.error('[LIVE_CLIENT] Failed to parse message:', e);
        }
      };

      this.ws.onclose = (ev) => {
        console.log('[LIVE_CLIENT] WebSocket connection closed.', ev.code, ev.reason);
        if (this.isRunning && this.reconnectAttempts < 4) {
          this.reconnectAttempts++;
          const delay = Math.min(800 * Math.pow(1.4, this.reconnectAttempts - 1), 3000);
          console.log(`[LIVE_CLIENT] Reconnecting in ${delay}ms (attempt ${this.reconnectAttempts}/4)...`);
          if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
          this.reconnectTimer = setTimeout(() => {
            if (this.isRunning) {
              this.connect(this.voiceName);
            }
          }, delay);
        } else {
          this.callbacks.onDisconnected();
          this.cleanup();
        }
      };

      this.ws.onerror = (ev: Event) => {
        console.warn('[LIVE_CLIENT] WebSocket notice:', ev.type || 'network event');
        if (!this.isRunning) {
          this.callbacks.onError('Live session connection interrupted. Click to reconnect.');
          this.setState('READY');
        }
      };
    } catch (err: any) {
      console.warn('[LIVE_CLIENT] Setup notice:', err?.message || err);
      this.callbacks.onError(err?.message || 'Failed to start Live session');
      this.cleanup();
    }
  }

  public sendSafe(payload: any): boolean {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      try {
        this.ws.send(typeof payload === 'string' ? payload : JSON.stringify(payload));
        return true;
      } catch (err) {
        console.warn('[LIVE_CLIENT_SEND_WARN]', err);
      }
    }
    return false;
  }

  private handleUserInterruption(): void {
    if (this.currentState === 'SPEAKING' || this.audioManager.isPlaying()) {
      console.log('[LIVE_CLIENT] User speech detected during playback -> forwarding barge-in.');
      this.callbacks.onInterrupted?.('user_vad');
    }
  }

  get screenStream(): MediaStream | null {
    return this.screenCapture.getStream();
  }

  get isScreenAwarenessActive(): boolean {
    return this.screenCapture.isActive;
  }

  async startScreenAwareness(options?: { sourceId?: string; sourceName?: string }): Promise<boolean> {
    if (this.screenCapture.isActive) {
      return true;
    }

    const started = await this.screenCapture.startStreaming(
      (base64Jpeg) => {
        this.sendSafe({
          type: 'video_frame',
          frame: base64Jpeg,
        });
      },
      () => {
        this.callbacks.onScreenShareChange?.(false);
        this.callbacks.onStateChange(this.currentState);
      },
      options
    );

    if (started) {
      this.callbacks.onScreenShareChange?.(true);
    }
    return started;
  }

  stopScreenAwareness(): void {
    if (this.screenCapture.isActive) {
      this.screenCapture.stop();
      this.callbacks.onScreenShareChange?.(false);
    }
  }

  async toggleScreenAwareness(options?: { sourceId?: string; sourceName?: string }): Promise<boolean> {
    if (this.screenCapture.isActive) {
      this.stopScreenAwareness();
      return false;
    } else {
      return await this.startScreenAwareness(options);
    }
  }

  sendTextMessage(text: string): void {
    this.setState('UNDERSTANDING');
    this.sendSafe({ type: 'text', text });
  }

  private setState(state: AssistantState): void {
    this.currentState = state;
    this.callbacks.onStateChange(state);
  }

  disconnect(): void {
    this.isRunning = false;
    this.reconnectAttempts = 0;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.cleanup();
  }

  private cleanup(): void {
    clearTimeout(this.speakingTimeout);
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.audioManager.stop();
    this.screenCapture.stop();
    this.callbacks.onScreenShareChange?.(false);
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.setState('READY');
  }

  get connected(): boolean {
    return this.ws !== null && this.ws.readyState === WebSocket.OPEN;
  }
}
