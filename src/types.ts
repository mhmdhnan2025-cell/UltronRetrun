export type AssistantState =
  | 'READY'
  | 'LISTENING'
  | 'UNDERSTANDING'
  | 'EXECUTING'
  | 'SPEAKING'
  | 'ERROR';

export type AssistantEmotion =
  | 'NEUTRAL'
  | 'HAPPY'
  | 'EXCITED'
  | 'CURIOUS'
  | 'PLAYFUL'
  | 'CALM'
  | 'CONCERNED'
  | 'SURPRISED'
  | 'SAD'
  | 'CONFIDENT'
  | 'AFFECTIONATE';

export interface ToolExecutionEvent {
  id: string;
  name: string;
  args: Record<string, any>;
  status: 'invoked' | 'running' | 'success' | 'error';
  result?: any;
  error?: string;
  timestamp: number;
}

export interface Conversation {
  id: string;
  title: string;
  tags?: string[];
  createdAt: number;
  updatedAt: number;
  summary?: string;
  summaryUpdatedAt?: number;
}

export interface GeneratedImageItem {
  id: string;
  url: string;
  prompt: string;
  aspectRatio?: string;
  style?: string;
  type: 'created' | 'edited';
  sourceImageUrl?: string;
  timestamp: number;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  role: 'user' | 'model' | 'assistant' | 'system' | 'tool';
  text: string;
  isStreaming?: boolean;
  isInterim?: boolean;
  audioAvailable?: boolean;
  hasAudioOutput?: boolean;
  images?: GeneratedImageItem[];
  toolCalls?: Array<{
    name: string;
    args: Record<string, any>;
  }>;
  toolResults?: Array<{
    name: string;
    result: any;
  }>;
  emotion?: AssistantEmotion;
  timestamp: number;
}

export interface SystemStatus {
  volume: number;
  muted: boolean;
  brightness: number;
  osPlatform: string;
  activeApp?: string;
  screenAwarenessActive: boolean;
  desktopBridgeConnected: boolean;
}

export type InterruptionMode = 'strict' | 'normal' | 'wake_word_only' | 'presentation';

export interface LiveVoiceConfig {
  voiceName: 'Kore' | 'Aoede' | 'Zephyr' | 'Leda' | 'Vega' | 'Lyra' | 'Fenrir' | 'Charon' | 'Orus' | 'Puck' | string;
  personality: string;
  languageMode: 'bilingual' | 'urdu_preferred' | 'english_preferred';
  interruptionMode: InterruptionMode;
}

export type VisualizerStyle = 'cosmic_galaxy' | 'pulsing' | 'wave' | 'particle';
export type VisualizerTheme =
  | 'obsidian_noir'
  | 'dark_aura'
  | 'cosmic_sapphire'
  | 'aurora'
  | 'cyberpunk'
  | 'emerald'
  | 'solar'
  | 'amethyst';
export type AppThemeMode = 'dark_aura' | 'default';

export interface VisualizerConfig {
  style: VisualizerStyle;
  theme: VisualizerTheme;
}

export interface QueuedSpeechPayload {
  id: string;
  conversationId: string;
  text: string;
  voiceName: string;
  onStart?: () => void;
  onEnd?: () => void;
}

export interface DesktopMediaSource {
  id: string;
  name: string;
  thumbnail: string;
  appIcon?: string | null;
  display_id?: string;
  isScreen?: boolean;
}

export interface ElectronAPI {
  isElectron: boolean;
  getDesktopSources: (options?: {
    types?: Array<'screen' | 'window'>;
    thumbnailSize?: { width: number; height: number };
    fetchWindowIcons?: boolean;
  }) => Promise<DesktopMediaSource[]>;
  selectDesktopSource?: (sourceId: string) => Promise<boolean>;
  onSourceSelected?: (callback: (sourceId: string) => void) => () => void;
}

export interface ReadingSection {
  id: number;
  title?: string;
  text: string;
}

export interface ReadingTask {
  taskId: string;
  title: string;
  status: 'idle' | 'speaking' | 'paused' | 'completed' | 'cancelled';
  sections: ReadingSection[];
  currentSectionIndex: number;
  currentText: string;
  completedSections: number[];
  remainingSections: number[];
  createdAt: number;
  updatedAt: number;
}

export interface ActiveTaskState {
  id: string;
  type: 'reading' | 'browser' | 'windows' | 'tool' | 'download';
  title: string;
  detail?: string;
  progress?: { current: number; total: number };
  status: 'running' | 'paused' | 'completed' | 'cancelled' | 'error';
  updatedAt: number;
}

export type HealthStatusLevel = 'healthy' | 'warning' | 'error' | 'checking';

export interface MicrophoneHealth {
  status: HealthStatusLevel;
  permission: 'granted' | 'prompt' | 'denied' | 'unsupported' | 'checking';
  deviceName: string;
  deviceCount: number;
  actionableTip: string;
  canRequestPermission: boolean;
}

export interface AudioOutputHealth {
  status: HealthStatusLevel;
  contextState: 'running' | 'suspended' | 'closed' | 'unsupported' | 'checking';
  deviceName: string;
  deviceCount: number;
  actionableTip: string;
  canTest: boolean;
}

export interface NetworkLatencyHealth {
  status: HealthStatusLevel;
  latencyMs: number | null;
  quality: 'optimal' | 'good' | 'moderate' | 'poor' | 'offline' | 'checking';
  actionableTip: string;
}

export interface SystemHealthState {
  overall: HealthStatusLevel;
  isChecking: boolean;
  lastChecked: number;
  microphone: MicrophoneHealth;
  audioOutput: AudioOutputHealth;
  network: NetworkLatencyHealth;
  summary: string;
  actionRequired: boolean;
  primaryAction?: {
    type: 'request_mic' | 'resume_audio' | 'retry_network';
    label: string;
  };
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }
}

