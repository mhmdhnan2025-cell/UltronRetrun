// Real-time bidirectional PCM Audio Manager for Gemini Live
import { audioPlaybackManager } from './audioPlaybackManager';
import { audioOutputManager } from './audioOutputManager';
import { InterruptionMode } from '../types';

export interface AudioDiagnostics {
  micInputLevel: number; // 0 - 100
  assistantOutputLevel: number; // 0 - 100
  userSpeechDetected: boolean;
  assistantSpeaking: boolean;
  interruptionCount: number;
  chunksReceived: number;
  chunksQueued: number;
  chunksPlayed: number;
  activeAudioInstances: number;
  selectedInputDeviceId: string;
  echoCancellation: boolean;
  noiseSuppression: boolean;
  autoGainControl: boolean;
  vadSensitivity: number;
  silenceThreshold: number;
  interruptSensitivity: number;
  trackSettings: any;
}

export interface AudioProcessingConfig {
  echoCancellation?: boolean;
  noiseSuppression?: boolean;
  autoGainControl?: boolean;
  vadSensitivity?: number;
  silenceThreshold?: number;
  interruptSensitivity?: number;
}

export class LiveAudioManager {
  private inputAudioCtx: AudioContext | null = null;
  private outputAudioCtx: AudioContext | null = null;
  private micStream: MediaStream | null = null;
  private inputProcessor: ScriptProcessorNode | null = null;
  private inputAnalyser: AnalyserNode | null = null;
  private zeroGainNode: GainNode | null = null;

  private onAudioChunkCallback: ((base64Pcm: string) => void) | null = null;
  private onUserSpeechDetectedCallback: (() => void) | null = null;
  private isMuted: boolean = false;
  private isListening: boolean = false;

  // Single Input Device & Processing Controls
  private selectedInputDeviceId: string = '';
  private echoCancellationEnabled: boolean = true;
  private noiseSuppressionEnabled: boolean = true;
  private autoGainControlEnabled: boolean = true;
  private vadSensitivity: number = 5; // 1 to 10
  private silenceThreshold: number = 0.035; // 0.01 to 0.10
  private interruptSensitivity: number = 5; // 1 to 10

  // Diagnostic Counters & Real-time Meters
  private interruptionMode: InterruptionMode = 'normal';
  private chunksReceived: number = 0;
  private chunksQueued: number = 0;
  private chunksPlayed: number = 0;
  private interruptionCount: number = 0;
  private micInputLevel: number = 0;
  private assistantOutputLevel: number = 0;
  private lastTrackSettings: any = null;

  // Hybrid VAD & Noise Rejection State
  private noiseFloor: number = 0.012;
  private consecutiveSpeechFrames: number = 0;
  private consecutiveSilenceFrames: number = 0;
  private isUserSpeaking: boolean = false;
  private lastSpeechTime: number = 0;
  private lastGenuineSpeechTime: number = 0;
  private speechForwardUntil: number = 0;
  private freqDataBuffer: Uint8Array = new Uint8Array(128);
  private sharedVisualizerFreqBuffer: Uint8Array = new Uint8Array(128);
  // Pre-allocated 64ms 16kHz silence frame (1024 Int16 samples = 2048 zero bytes)
  // Keeps Gemini 3.8 Live's server-side VAD clock running smoothly even when gated
  private readonly silenceFrameBase64: string =
    typeof window !== 'undefined' ? window.btoa(String.fromCharCode(...new Uint8Array(2048))) : '';

  private readonly STORAGE_INPUT_KEY = 'myra_audio_input_device_id';
  private readonly STORAGE_ECHO_KEY = 'myra_echo_cancellation';
  private readonly STORAGE_NOISE_KEY = 'myra_noise_suppression';
  private readonly STORAGE_AGC_KEY = 'myra_auto_gain_control';
  private readonly STORAGE_VAD_KEY = 'myra_vad_sensitivity';
  private readonly STORAGE_SILENCE_KEY = 'myra_silence_threshold';
  private readonly STORAGE_INTERRUPT_KEY = 'myra_interrupt_sensitivity';

  constructor() {
    this.loadSavedConfig();

    audioOutputManager.registerLiveOutputController({
      cancel: () => this.interrupt(),
      isPlaying: () => this.isPlaying(),
    });
  }

  private loadSavedConfig(): void {
    try {
      if (typeof window !== 'undefined') {
        const savedInput = localStorage.getItem(this.STORAGE_INPUT_KEY);
        if (savedInput !== null) this.selectedInputDeviceId = savedInput;

        const savedEcho = localStorage.getItem(this.STORAGE_ECHO_KEY);
        if (savedEcho !== null) this.echoCancellationEnabled = savedEcho === 'true';

        const savedNoise = localStorage.getItem(this.STORAGE_NOISE_KEY);
        if (savedNoise !== null) this.noiseSuppressionEnabled = savedNoise === 'true';

        const savedAgc = localStorage.getItem(this.STORAGE_AGC_KEY);
        if (savedAgc !== null) this.autoGainControlEnabled = savedAgc === 'true';

        const savedVad = localStorage.getItem(this.STORAGE_VAD_KEY);
        if (savedVad !== null) this.vadSensitivity = Math.max(1, Math.min(10, Number(savedVad) || 5));

        const savedSilence = localStorage.getItem(this.STORAGE_SILENCE_KEY);
        if (savedSilence !== null) this.silenceThreshold = Math.max(0.01, Math.min(0.1, Number(savedSilence) || 0.035));

        const savedInterrupt = localStorage.getItem(this.STORAGE_INTERRUPT_KEY);
        if (savedInterrupt !== null) this.interruptSensitivity = Math.max(1, Math.min(10, Number(savedInterrupt) || 5));
      }
    } catch {
      // Use defaults
    }
  }

  public isPlaying(): boolean {
    return audioPlaybackManager.isPlaying();
  }

  public isAssistantSpeaking(): boolean {
    return audioPlaybackManager.isPlaying();
  }

  public async getAvailableMicrophones(): Promise<MediaDeviceInfo[]> {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) {
      return [];
    }
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      return devices.filter((d) => d.kind === 'audioinput');
    } catch {
      return [];
    }
  }

  public getSelectedInputDeviceId(): string {
    return this.selectedInputDeviceId;
  }

  public async setInputDevice(deviceId: string): Promise<void> {
    this.selectedInputDeviceId = deviceId;
    try {
      localStorage.setItem(this.STORAGE_INPUT_KEY, deviceId);
    } catch {}

    if (this.isListening && this.onAudioChunkCallback) {
      const currentChunkCb = this.onAudioChunkCallback;
      const currentSpeechCb = this.onUserSpeechDetectedCallback || undefined;
      await this.startRecording(currentChunkCb, currentSpeechCb);
    }
  }

  public updateProcessingConfig(config: AudioProcessingConfig): void {
    if (config.echoCancellation !== undefined) {
      this.echoCancellationEnabled = config.echoCancellation;
      try { localStorage.setItem(this.STORAGE_ECHO_KEY, String(config.echoCancellation)); } catch {}
    }
    if (config.noiseSuppression !== undefined) {
      this.noiseSuppressionEnabled = config.noiseSuppression;
      try { localStorage.setItem(this.STORAGE_NOISE_KEY, String(config.noiseSuppression)); } catch {}
    }
    if (config.autoGainControl !== undefined) {
      this.autoGainControlEnabled = config.autoGainControl;
      try { localStorage.setItem(this.STORAGE_AGC_KEY, String(config.autoGainControl)); } catch {}
    }
    if (config.vadSensitivity !== undefined) {
      this.vadSensitivity = Math.max(1, Math.min(10, config.vadSensitivity));
      try { localStorage.setItem(this.STORAGE_VAD_KEY, String(this.vadSensitivity)); } catch {}
    }
    if (config.silenceThreshold !== undefined) {
      this.silenceThreshold = Math.max(0.01, Math.min(0.1, config.silenceThreshold));
      try { localStorage.setItem(this.STORAGE_SILENCE_KEY, String(this.silenceThreshold)); } catch {}
    }
    if (config.interruptSensitivity !== undefined) {
      this.interruptSensitivity = Math.max(1, Math.min(10, config.interruptSensitivity));
      try { localStorage.setItem(this.STORAGE_INTERRUPT_KEY, String(this.interruptSensitivity)); } catch {}
    }

    if (this.micStream) {
      const audioTrack = this.micStream.getAudioTracks()[0];
      if (audioTrack && typeof audioTrack.applyConstraints === 'function') {
        audioTrack.applyConstraints({
          echoCancellation: this.echoCancellationEnabled ? { ideal: true } : false,
          noiseSuppression: this.noiseSuppressionEnabled ? { ideal: true } : false,
          autoGainControl: this.autoGainControlEnabled ? { ideal: true } : false,
        }).catch((err) => {
          console.warn('[AUDIO_MANAGER] Could not apply dynamic track constraints:', err);
        });
      }
    }
  }

  public getProcessingConfig(): AudioProcessingConfig {
    return {
      echoCancellation: this.echoCancellationEnabled,
      noiseSuppression: this.noiseSuppressionEnabled,
      autoGainControl: this.autoGainControlEnabled,
      vadSensitivity: this.vadSensitivity,
      silenceThreshold: this.silenceThreshold,
      interruptSensitivity: this.interruptSensitivity,
    };
  }

  public setInterruptionMode(mode: InterruptionMode): void {
    this.interruptionMode = mode;
  }

  public getInterruptionMode(): InterruptionMode {
    return this.interruptionMode;
  }

  public getAudioDiagnostics(): AudioDiagnostics {
    return {
      micInputLevel: this.micInputLevel,
      assistantOutputLevel: audioPlaybackManager.getOutputLevel(),
      userSpeechDetected: this.isUserSpeaking && !this.isPlaying(),
      assistantSpeaking: this.isPlaying(),
      interruptionCount: this.interruptionCount,
      chunksReceived: this.chunksReceived,
      chunksQueued: this.chunksQueued,
      chunksPlayed: this.chunksPlayed,
      activeAudioInstances: audioPlaybackManager.getQueueLength(),
      selectedInputDeviceId: this.selectedInputDeviceId,
      echoCancellation: this.echoCancellationEnabled,
      noiseSuppression: this.noiseSuppressionEnabled,
      autoGainControl: this.autoGainControlEnabled,
      vadSensitivity: this.vadSensitivity,
      silenceThreshold: this.silenceThreshold,
      interruptSensitivity: this.interruptSensitivity,
      trackSettings: this.lastTrackSettings,
    };
  }

  public hasRecentGenuineSpeech(withinMs: number = 1800): boolean {
    return Date.now() - this.lastGenuineSpeechTime < withinMs;
  }

  async startRecording(
    onAudioChunk: (base64Pcm: string) => void,
    onUserSpeechDetected?: () => void
  ): Promise<void> {
    this.onAudioChunkCallback = onAudioChunk;
    this.onUserSpeechDetectedCallback = onUserSpeechDetected || null;
    this.isListening = true;

    if (this.micStream) {
      try {
        this.micStream.getTracks().forEach((track) => track.stop());
      } catch {}
      this.micStream = null;
    }

    if (this.inputProcessor) {
      try {
        this.inputProcessor.disconnect();
      } catch {}
      this.inputProcessor = null;
    }

    if (this.zeroGainNode) {
      try {
        this.zeroGainNode.disconnect();
      } catch {}
      this.zeroGainNode = null;
    }

    if (this.inputAnalyser) {
      try {
        this.inputAnalyser.disconnect();
      } catch {}
      this.inputAnalyser = null;
    }

    const audioConstraints: MediaTrackConstraints = {
      echoCancellation: this.echoCancellationEnabled ? { ideal: true } : false,
      noiseSuppression: this.noiseSuppressionEnabled ? { ideal: true } : false,
      autoGainControl: this.autoGainControlEnabled ? { ideal: true } : false,
      channelCount: { ideal: 1 },
      sampleRate: { ideal: 16000 },
    };

    if (this.selectedInputDeviceId) {
      audioConstraints.deviceId = { ideal: this.selectedInputDeviceId };
    }

    let stream: MediaStream | null = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: audioConstraints,
      });
    } catch (err) {
      console.warn('[AUDIO_MANAGER] getUserMedia with specific constraints failed, attempting fallback:', err);
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
      } catch (fallbackErr) {
        this.isListening = false;
        throw fallbackErr;
      }
    }

    if (!this.isListening) {
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }
      return;
    }

    this.micStream = stream;

    const audioTrack = stream.getAudioTracks()[0];
    if (audioTrack) {
      const settings = audioTrack.getSettings();
      this.lastTrackSettings = {
        deviceId: settings.deviceId,
        sampleRate: settings.sampleRate,
        channelCount: settings.channelCount,
        echoCancellation: settings.echoCancellation,
        noiseSuppression: settings.noiseSuppression,
        autoGainControl: settings.autoGainControl,
      };
    }

    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!this.inputAudioCtx || this.inputAudioCtx.state === 'closed') {
      try {
        this.inputAudioCtx = new AudioCtx({ sampleRate: 16000 });
      } catch {
        this.inputAudioCtx = new AudioCtx();
      }
    }

    if (this.inputAudioCtx.state === 'suspended') {
      await this.inputAudioCtx.resume().catch(() => {});
    }

    if (!this.inputAudioCtx || !this.micStream) {
      return;
    }

    const currentCtx = this.inputAudioCtx;
    const source = currentCtx.createMediaStreamSource(this.micStream);
    this.inputAnalyser = currentCtx.createAnalyser();
    this.inputAnalyser.fftSize = 256;
    this.inputAnalyser.smoothingTimeConstant = 0.78;

    // 1024 samples (~64ms at 16kHz) for ultra-low-latency native Gemini Live feel
    this.inputProcessor = currentCtx.createScriptProcessor(1024, 1, 1);

    this.zeroGainNode = currentCtx.createGain();
    this.zeroGainNode.gain.value = 0;

    source.connect(this.inputAnalyser);
    this.inputAnalyser.connect(this.inputProcessor);
    this.inputProcessor.connect(this.zeroGainNode);
    this.zeroGainNode.connect(currentCtx.destination);

    const actualSampleRate = currentCtx.sampleRate;

    this.inputProcessor.onaudioprocess = (e) => {
      const outputData = e.outputBuffer.getChannelData(0);
      outputData.fill(0);

      if (!this.isListening || this.isMuted) {
        this.micInputLevel = 0;
        return;
      }

      const inputData = e.inputBuffer.getChannelData(0);

      let sumSquares = 0;
      let zeroCrossings = 0;
      let prevSample = inputData[0] || 0;

      for (let i = 0; i < inputData.length; i++) {
        const s = inputData[i];
        sumSquares += s * s;
        if ((s >= 0 && prevSample < 0) || (s < 0 && prevSample >= 0)) {
          zeroCrossings++;
        }
        prevSample = s;
      }

      const rms = Math.sqrt(sumSquares / inputData.length);
      const zcr = zeroCrossings / inputData.length;
      const now = Date.now();

      this.micInputLevel = Math.min(100, Math.round(rms * 450));
      this.assistantOutputLevel = audioPlaybackManager.getOutputLevel();

      if (rms < 0.035) {
        this.noiseFloor = this.noiseFloor * 0.94 + rms * 0.06;
        if (this.noiseFloor < 0.004) this.noiseFloor = 0.004;
        if (this.noiseFloor > 0.03) this.noiseFloor = 0.03;
      }

      let voiceEnergy = 0;
      let lowHumEnergy = 0;
      let highNoiseEnergy = 0;

      if (this.inputAnalyser) {
        try {
          this.inputAnalyser.getByteFrequencyData(this.freqDataBuffer);
          for (let b = 0; b < 5; b++) lowHumEnergy += this.freqDataBuffer[b];
          for (let b = 5; b <= 45; b++) voiceEnergy += this.freqDataBuffer[b];
          for (let b = 60; b < 128; b++) highNoiseEnergy += this.freqDataBuffer[b];
        } catch {}
      }

      const aiIsSpeaking = this.isPlaying();
      const isTransientClick = zcr > 0.34 || (highNoiseEnergy / 68 > 140 && voiceEnergy / 41 < 75);
      const isLowHum = zcr < 0.018;

      const sensitivityMultiplier = 1.45 - (this.vadSensitivity / 10) * 0.7;
      const speechRmsThreshold = Math.max(this.noiseFloor * 2.2, this.silenceThreshold * sensitivityMultiplier * 0.85);
      const isSpeechSpectrum = (voiceEnergy / 41) > Math.max((lowHumEnergy / 5) * 0.65, (highNoiseEnergy / 68) * 1.0);
      const isSpeechCandidate =
        rms > speechRmsThreshold && !isTransientClick && !isLowHum && (isSpeechSpectrum || rms > 0.08);

      if (isSpeechCandidate) {
        this.consecutiveSpeechFrames++;
        this.consecutiveSilenceFrames = 0;
      } else {
        this.consecutiveSilenceFrames++;
        if (this.consecutiveSilenceFrames >= 2) {
          this.consecutiveSpeechFrames = 0;
        }
      }

      const encodeFrame = () => {
        const pcm16 = this.resampleAndConvertPCM(inputData, actualSampleRate);
        return this.arrayBufferToBase64(pcm16.buffer);
      };

      // When AI is NOT speaking: continuous low-latency 16kHz PCM streaming to Gemini 3.8 Live
      if (!aiIsSpeaking) {
        if (this.consecutiveSpeechFrames >= 2) {
          this.lastGenuineSpeechTime = now;
          this.isUserSpeaking = true;
          this.lastSpeechTime = now;
        } else if (this.consecutiveSilenceFrames > 4) {
          this.isUserSpeaking = false;
        }
        if (this.onAudioChunkCallback) {
          this.onAudioChunkCallback(encodeFrame());
        }
        return;
      }

      // While AI IS speaking:
      // 1) Pure Native Gemini Live Mode ('normal'): stream browser AEC-cleaned mic audio continuously
      //    so Gemini 3.8 Live handles natural turn-taking & instant barge-in natively!
      if (this.interruptionMode === 'normal') {
        const echoAwareThreshold = Math.max(0.032, this.noiseFloor * 2.6);
        if (isSpeechCandidate && this.consecutiveSpeechFrames >= 2 && rms > echoAwareThreshold) {
          this.lastGenuineSpeechTime = now;
          this.isUserSpeaking = true;
        } else {
          this.isUserSpeaking = false;
        }
        if (this.onAudioChunkCallback) {
          this.onAudioChunkCallback(encodeFrame());
        }
        return;
      }

      // 2) Presentation / Wake-Word Only: send clean silence clock frames so Gemini never interrupts
      if (this.interruptionMode === 'presentation' || this.interruptionMode === 'wake_word_only') {
        this.isUserSpeaking = false;
        if (this.onAudioChunkCallback && this.silenceFrameBase64) {
          this.onAudioChunkCallback(this.silenceFrameBase64);
        }
        return;
      }

      // 3) Strict Anti-Noise Mode: send clean silence during speaker echo, switch instantly to live voice on real speech
      const strictThreshold = Math.max(0.058, this.noiseFloor * 3.5);
      const isGenuineSpeech =
        isSpeechCandidate &&
        this.consecutiveSpeechFrames >= 3 &&
        rms > strictThreshold;

      if (isGenuineSpeech) {
        this.lastGenuineSpeechTime = now;
        this.speechForwardUntil = now + 1800;
        if (now - this.lastSpeechTime > 450) {
          this.lastSpeechTime = now;
          this.isUserSpeaking = true;
          if (this.onUserSpeechDetectedCallback) {
            this.onUserSpeechDetectedCallback();
          }
        }
        if (this.onAudioChunkCallback) {
          this.onAudioChunkCallback(encodeFrame());
        }
      } else if (now < this.speechForwardUntil) {
        if (this.onAudioChunkCallback) {
          this.onAudioChunkCallback(encodeFrame());
        }
      } else {
        this.isUserSpeaking = false;
        if (this.onAudioChunkCallback && this.silenceFrameBase64) {
          this.onAudioChunkCallback(this.silenceFrameBase64);
        }
      }
    };
  }

  public async setOutputDevice(deviceId: string): Promise<boolean> {
    return audioPlaybackManager.setOutputDevice(deviceId);
  }

  playPcmChunk(base64Audio: string): void {
    try {
      this.chunksReceived++;
      this.chunksQueued++;
      audioPlaybackManager.enqueueChunk(base64Audio);
      this.chunksPlayed++;
    } catch (e) {
      console.warn('[AUDIO_MANAGER] playPcmChunk warning:', e);
    }
  }

  interrupt(source: string = 'LiveAudioManager'): void {
    this.interruptionCount++;
    audioPlaybackManager.interrupt(source);
  }

  public getRealtimeLevel(): number {
    if (audioPlaybackManager.isPlaying()) {
      return audioPlaybackManager.getNormalizedOutputLevel();
    }
    return Math.min(1, this.micInputLevel / 100);
  }

  getFrequencyData(mode: 'input' | 'output' | 'combined' = 'combined'): Uint8Array {
    const dataArray = this.sharedVisualizerFreqBuffer;

    if (mode === 'output') {
      if (!audioPlaybackManager.fillFrequencyData(dataArray)) {
        dataArray.fill(0);
      }
      return dataArray;
    }

    if (mode === 'input') {
      if (this.inputAnalyser && this.isListening && !this.isMuted) {
        try {
          this.inputAnalyser.getByteFrequencyData(dataArray);
          return dataArray;
        } catch {}
      }
      dataArray.fill(0);
      return dataArray;
    }

    if (audioPlaybackManager.fillFrequencyData(dataArray)) {
      return dataArray;
    }
    if (this.inputAnalyser && this.isListening && !this.isMuted) {
      try {
        this.inputAnalyser.getByteFrequencyData(dataArray);
        return dataArray;
      } catch {}
    }

    dataArray.fill(0);
    return dataArray;
  }

  setMute(mute: boolean): void {
    this.isMuted = mute;
  }

  emergencyStop(): void {
    this.isListening = false;
    this.isUserSpeaking = false;
    this.consecutiveSpeechFrames = 0;
    this.consecutiveSilenceFrames = 0;
    this.speechForwardUntil = 0;
    audioPlaybackManager.emergencyStop();
  }

  stop(): void {
    this.isListening = false;
    this.interrupt();

    if (this.micStream) {
      try {
        this.micStream.getTracks().forEach((track) => track.stop());
      } catch {}
      this.micStream = null;
    }
    if (this.inputProcessor) {
      try {
        this.inputProcessor.disconnect();
      } catch {}
      this.inputProcessor = null;
    }
    if (this.inputAnalyser) {
      try {
        this.inputAnalyser.disconnect();
      } catch {}
      this.inputAnalyser = null;
    }
    if (this.inputAudioCtx) {
      try {
        if (this.inputAudioCtx.state === 'running') {
          this.inputAudioCtx.suspend().catch(() => {});
        }
      } catch {}
    }
    if (this.outputAudioCtx) {
      try {
        if (this.outputAudioCtx.state === 'running') {
          this.outputAudioCtx.suspend().catch(() => {});
        }
      } catch {}
    }
  }

  private resampleAndConvertPCM(inputData: Float32Array, inputSampleRate: number): Int16Array {
    if (!inputSampleRate || inputSampleRate === 16000) {
      return this.floatTo16BitPCM(inputData);
    }
    const ratio = inputSampleRate / 16000;
    const outputLength = Math.round(inputData.length / ratio);
    const output = new Int16Array(outputLength);

    for (let i = 0; i < outputLength; i++) {
      const srcIdx = i * ratio;
      const index = Math.floor(srcIdx);
      const frac = srcIdx - index;
      const s0 = inputData[index] || 0;
      const s1 = inputData[index + 1] || s0;
      const val = s0 + frac * (s1 - s0);
      const clamped = Math.max(-1, Math.min(1, val));
      output[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
    }
    return output;
  }

  private floatTo16BitPCM(input: Float32Array): Int16Array {
    const output = new Int16Array(input.length);
    for (let i = 0; i < input.length; i++) {
      const s = Math.max(-1, Math.min(1, input[i]));
      output[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    return output;
  }

  private arrayBufferToBase64(buffer: ArrayBuffer): string {
    const bytes = new Uint8Array(buffer);
    const len = bytes.byteLength;
    const chunkSize = 0x8000;
    const parts: string[] = [];
    for (let i = 0; i < len; i += chunkSize) {
      const sub = bytes.subarray(i, Math.min(i + chunkSize, len));
      parts.push(String.fromCharCode.apply(null, sub as unknown as number[]));
    }
    return window.btoa(parts.join(''));
  }
}
