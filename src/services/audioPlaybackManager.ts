// src/services/audioPlaybackManager.ts
// Single authoritative AudioPlaybackManager for all Ultron assistant speech.
// Owns the 24kHz AudioContext, direct sequential PCM chunk scheduling, playback lifecycle,
// interruption handling, audio metering, and hardware device routing.

export type PlaybackState = 'IDLE' | 'BUFFERING' | 'PLAYING' | 'INTERRUPTED' | 'STOPPED';
export type AudioMode = 'LIVE_NATIVE_AUDIO' | 'HTTP_GEMINI_TTS';
export type AudioSource = 'GEMINI_LIVE' | 'GEMINI_HTTP_TTS';

export type AudioDeviceType = 'headphones' | 'speaker' | 'bluetooth' | 'hdmi' | 'default' | 'other';

export interface AudioOutputDevice {
  deviceId: string;
  label: string;
  isDefault?: boolean;
  type: AudioDeviceType;
  groupId?: string;
}

export type DeviceChangeListener = (devices: AudioOutputDevice[], selectedDeviceId: string) => void;

export interface PlaybackDiagnostics {
  state: PlaybackState;
  queueLength: number;
  chunksReceived: number;
  chunksPlayed: number;
  chunksDropped: number;
  audioContextState: string;
  selectedDeviceId: string;
  selectedDeviceLabel: string;
  outputLevel: number;
  isPlaying: boolean;
  nextScheduledTime: number;
  currentTime: number;
}

export class AudioPlaybackManager {
  private static instance: AudioPlaybackManager | null = null;

  // Authoritative Playback State
  private state: PlaybackState = 'IDLE';
  private currentMode: AudioMode = 'LIVE_NATIVE_AUDIO';
  private activeSource: AudioSource | null = null;

  // Master Web Audio Engine
  private audioCtx: AudioContext | null = null;
  private gainNode: GainNode | null = null;
  private analyserNode: AnalyserNode | null = null;
  private analyserDataArray: Uint8Array | null = null;

  // Direct sequential WebAudio scheduling
  private nextScheduledTime: number = 0;
  private activeSourceNodes: Set<AudioBufferSourceNode> = new Set();
  private endTimeout: any = null;
  private smoothedLevel: number = 0;

  // Metrics and diagnostics
  private chunksReceived: number = 0;
  private chunksPlayed: number = 0;
  private chunksDropped: number = 0;
  private lastChunkTime: number = 0;

  // Event callbacks (multi-listener safe)
  private playbackStartListeners: Set<() => void> = new Set();
  private playbackEndListeners: Set<() => void> = new Set();
  private oneShotPlaybackEndListeners: Set<() => void> = new Set();
  private onInterruptedCallback: ((source: string) => void) | null = null;
  private onErrorCallback: ((error: any) => void) | null = null;
  private onStateChangeCallback: ((state: PlaybackState) => void) | null = null;
  private onOutputLevelCallback: ((level: number) => void) | null = null;

  // Hardware output device routing
  private devices: AudioOutputDevice[] = [];
  private selectedDeviceId: string = '';
  private selectedDeviceLabel: string = 'Default Windows Device';
  private registeredContexts: Set<AudioContext> = new Set();
  private deviceListeners: Set<DeviceChangeListener> = new Set();
  private isInitialized: boolean = false;

  private readonly STORAGE_KEY_ID = 'myra_audio_output_device_id';
  private readonly STORAGE_KEY_LABEL = 'myra_audio_output_device_label';

  // Sample Rate: 24,000 Hz Linear PCM
  private readonly OUTPUT_SAMPLE_RATE = 24000;

  private constructor() {
    if (typeof window !== 'undefined') {
      this.loadSavedDevice();
      this.setupDeviceChangeListener();
    }
  }

  public static getInstance(): AudioPlaybackManager {
    if (!AudioPlaybackManager.instance) {
      AudioPlaybackManager.instance = new AudioPlaybackManager();
    }
    return AudioPlaybackManager.instance;
  }

  // --- AUDIO CONTEXT INITIALIZATION ---

  public getAudioContext(): AudioContext {
    if (!this.audioCtx || this.audioCtx.state === 'closed') {
      const AudioCtxClass = window.AudioContext || (window as any).webkitAudioContext;
      try {
        this.audioCtx = new AudioCtxClass({
          sampleRate: this.OUTPUT_SAMPLE_RATE,
          latencyHint: 'playback',
        });
      } catch {
        this.audioCtx = new AudioCtxClass();
      }

      this.gainNode = this.audioCtx.createGain();
      this.gainNode.gain.setValueAtTime(1.0, this.audioCtx.currentTime);

      this.analyserNode = this.audioCtx.createAnalyser();
      this.analyserNode.fftSize = 256;
      this.analyserNode.smoothingTimeConstant = 0.72;
      this.analyserDataArray = new Uint8Array(this.analyserNode.frequencyBinCount);

      this.gainNode.connect(this.analyserNode);
      this.analyserNode.connect(this.audioCtx.destination);

      this.registeredContexts.add(this.audioCtx);
      this.applyToContext(this.audioCtx).catch(() => {});
    }
    return this.audioCtx;
  }

  public async unlockAudioContext(): Promise<boolean> {
    try {
      const ctx = this.getAudioContext();
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      return ctx.state === 'running';
    } catch (err) {
      console.warn('[AUDIO] Failed to unlock AudioContext:', err);
      return false;
    }
  }

  // --- PLAYBACK LIFECYCLE & STATE MANAGEMENT ---

  public getState(): PlaybackState {
    return this.state;
  }

  private emitPlaybackStart(): void {
    this.playbackStartListeners.forEach((cb) => {
      try {
        cb();
      } catch {}
    });
  }

  private emitPlaybackEnd(): void {
    this.playbackEndListeners.forEach((cb) => {
      try {
        cb();
      } catch {}
    });
    if (this.oneShotPlaybackEndListeners.size > 0) {
      const shots = Array.from(this.oneShotPlaybackEndListeners);
      this.oneShotPlaybackEndListeners.clear();
      shots.forEach((cb) => {
        try {
          cb();
        } catch {}
      });
    }
  }

  private setState(newState: PlaybackState): void {
    if (this.state === newState) return;
    const oldState = this.state;
    this.state = newState;
    this.onStateChangeCallback?.(newState);

    if (newState === 'PLAYING' && oldState !== 'PLAYING') {
      this.emitPlaybackStart();
    } else if (newState === 'IDLE' && oldState === 'PLAYING') {
      this.smoothedLevel = 0;
      this.emitPlaybackEnd();
    }
  }

  public notifyTurnComplete(): void {
    if (this.activeSourceNodes.size === 0 && (this.state === 'PLAYING' || this.state === 'BUFFERING')) {
      clearTimeout(this.endTimeout);
      this.endTimeout = setTimeout(() => {
        if (this.activeSourceNodes.size === 0 && this.state !== 'IDLE') {
          this.setState('IDLE');
        }
      }, 180);
    }
  }

  public isPlaying(): boolean {
    if (this.state === 'INTERRUPTED' || this.state === 'STOPPED' || this.state === 'IDLE') {
      return false;
    }
    if (this.activeSourceNodes.size === 0) {
      return false;
    }
    if (!this.audioCtx || this.audioCtx.state !== 'running') {
      return false;
    }
    return this.audioCtx.currentTime < this.nextScheduledTime + 0.05;
  }

  public isAssistantSpeaking(): boolean {
    return this.isPlaying();
  }

  // --- AUDIO CHUNK QUEUING & PLAYBACK ---

  public enqueueChunk(pcmData: string | Uint8Array | ArrayBuffer): void {
    if (!pcmData) return;
    this.chunksReceived++;
    this.lastChunkTime = Date.now();
    clearTimeout(this.endTimeout);

    try {
      const ctx = this.getAudioContext();
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }

      let rawBytes: Uint8Array;
      if (typeof pcmData === 'string') {
        const binaryStr = atob(pcmData);
        const len = binaryStr.length;
        rawBytes = new Uint8Array(len);
        for (let i = 0; i < len; i++) {
          rawBytes[i] = binaryStr.charCodeAt(i);
        }
      } else if (pcmData instanceof Uint8Array) {
        rawBytes = pcmData;
      } else {
        rawBytes = new Uint8Array(pcmData);
      }

      if (rawBytes.length < 2) return;

      let offset = 0;
      let sampleRate = this.OUTPUT_SAMPLE_RATE;
      if (
        rawBytes.length > 44 &&
        rawBytes[0] === 0x52 &&
        rawBytes[1] === 0x49 &&
        rawBytes[2] === 0x46 &&
        rawBytes[3] === 0x46
      ) {
        sampleRate =
          rawBytes[24] | (rawBytes[25] << 8) | (rawBytes[26] << 16) | (rawBytes[27] << 24);
        offset = 44;
      }

      const pcm16Bytes = rawBytes.subarray(offset);
      const numSamples = Math.floor(pcm16Bytes.length / 2);
      if (numSamples <= 0) return;

      const targetRate = sampleRate || this.OUTPUT_SAMPLE_RATE;
      const audioBuffer = ctx.createBuffer(1, numSamples, targetRate);
      const channelData = audioBuffer.getChannelData(0);
      const dataView = new DataView(
        pcm16Bytes.buffer,
        pcm16Bytes.byteOffset,
        numSamples * 2
      );

      for (let i = 0; i < numSamples; i++) {
        channelData[i] = dataView.getInt16(i * 2, true) / 32768.0;
      }

      this.scheduleBuffer(audioBuffer);
    } catch (err: any) {
      console.warn('[AUDIO] Failed to enqueue audio chunk:', err);
      this.chunksDropped++;
      this.onErrorCallback?.(err);
    }
  }

  private scheduleBuffer(buffer: AudioBuffer): void {
    const ctx = this.getAudioContext();
    const now = ctx.currentTime;

    // Ensure master gain is restored to full volume after any prior click-free interrupt fade
    if (this.gainNode) {
      this.gainNode.gain.cancelScheduledValues(now);
      this.gainNode.gain.setValueAtTime(1.0, now);
    }

    const isFreshStart =
      this.state === 'IDLE' ||
      this.state === 'STOPPED' ||
      this.state === 'INTERRUPTED' ||
      this.activeSourceNodes.size === 0;

    const needsRecovery = this.nextScheduledTime < now + 0.004;
    let startTime: number;

    if (isFreshStart) {
      // 140ms initial jitter cushion absorbs network bursts right from syllable #1
      startTime = now + 0.14;
    } else if (needsRecovery) {
      // 90ms smooth recovery cushion on genuine network hiccup + 2ms fade-in to eliminate clicks
      startTime = now + 0.09;
      const ch = buffer.getChannelData(0);
      const fadeSamples = Math.min(48, Math.floor(ch.length / 2));
      for (let i = 0; i < fadeSamples; i++) {
        ch[i] *= i / fadeSamples;
      }
    } else {
      // Exact sample-accurate gapless chaining during continuous speech
      startTime = this.nextScheduledTime;
    }

    this.nextScheduledTime = startTime + buffer.duration;

    const sourceNode = ctx.createBufferSource();
    sourceNode.buffer = buffer;

    if (this.gainNode) {
      sourceNode.connect(this.gainNode);
    } else {
      sourceNode.connect(ctx.destination);
    }

    this.activeSourceNodes.add(sourceNode);

    if (this.state !== 'PLAYING') {
      this.setState('PLAYING');
    }

    sourceNode.onended = () => {
      this.activeSourceNodes.delete(sourceNode);
      this.chunksPlayed++;

      if (this.activeSourceNodes.size === 0) {
        clearTimeout(this.endTimeout);
        this.endTimeout = setTimeout(() => {
          if (this.activeSourceNodes.size === 0 && this.state === 'PLAYING') {
            this.setState('IDLE');
          }
        }, 280);
      }
    };

    try {
      sourceNode.start(startTime);
    } catch (err) {
      console.warn('[AUDIO] SourceNode start error:', err);
      this.activeSourceNodes.delete(sourceNode);
    }
  }

  // --- INTERRUPTION & STOP METHODS ---

  public interrupt(source: string = 'user'): void {
    clearTimeout(this.endTimeout);

    // Quick 8ms click-free fade-out before halting scheduled nodes
    if (this.audioCtx && this.gainNode) {
      const now = this.audioCtx.currentTime;
      try {
        this.gainNode.gain.cancelScheduledValues(now);
        this.gainNode.gain.setValueAtTime(this.gainNode.gain.value, now);
        this.gainNode.gain.linearRampToValueAtTime(0.0001, now + 0.008);
      } catch {}
    }

    const nodesToStop = Array.from(this.activeSourceNodes);
    this.activeSourceNodes.clear();
    this.smoothedLevel = 0;

    if (this.audioCtx) {
      this.nextScheduledTime = this.audioCtx.currentTime;
    } else {
      this.nextScheduledTime = 0;
    }

    // Stop nodes right after the 8ms fade completes
    setTimeout(() => {
      nodesToStop.forEach((node) => {
        try {
          node.onended = null;
          node.stop();
          node.disconnect();
        } catch {}
      });
    }, 10);

    this.setState('INTERRUPTED');
    this.onInterruptedCallback?.(source);

    setTimeout(() => {
      if (this.state === 'INTERRUPTED') {
        this.setState('IDLE');
      }
    }, 35);
  }

  public stop(): void {
    clearTimeout(this.endTimeout);
    this.activeSourceNodes.forEach((node) => {
      try {
        node.onended = null;
        node.stop();
        node.disconnect();
      } catch {}
    });
    this.activeSourceNodes.clear();
    this.smoothedLevel = 0;

    if (this.audioCtx) {
      this.nextScheduledTime = this.audioCtx.currentTime;
    }

    this.setState('STOPPED');
    setTimeout(() => {
      if (this.state === 'STOPPED') {
        this.setState('IDLE');
      }
    }, 35);
  }

  public emergencyStop(): void {
    clearTimeout(this.endTimeout);

    this.activeSourceNodes.forEach((node) => {
      try {
        node.onended = null;
        node.stop();
        node.disconnect();
      } catch {}
    });
    this.activeSourceNodes.clear();
    this.smoothedLevel = 0;

    if (this.audioCtx) {
      this.nextScheduledTime = this.audioCtx.currentTime;
      if (this.audioCtx.state === 'suspended') {
        this.audioCtx.resume().catch(() => {});
      }
    } else {
      this.nextScheduledTime = 0;
    }

    this.setState('IDLE');
    this.emitPlaybackEnd();
  }

  public clear(): void {
    clearTimeout(this.endTimeout);
    this.activeSourceNodes.forEach((node) => {
      try {
        node.onended = null;
        node.stop();
        node.disconnect();
      } catch {}
    });
    this.activeSourceNodes.clear();
    this.smoothedLevel = 0;
    if (this.audioCtx) {
      this.nextScheduledTime = this.audioCtx.currentTime;
    }
    this.setState('IDLE');
  }

  public stopAllPlayback(): void {
    this.stop();
  }

  // --- EVENT CALLBACK REGISTRATION ---

  public onPlaybackStart(callback: () => void): () => void {
    this.playbackStartListeners.add(callback);
    return () => {
      this.playbackStartListeners.delete(callback);
    };
  }

  public onPlaybackEnd(callback: () => void): () => void {
    this.playbackEndListeners.add(callback);
    return () => {
      this.playbackEndListeners.delete(callback);
    };
  }

  public oncePlaybackEnd(callback: () => void): () => void {
    this.oneShotPlaybackEndListeners.add(callback);
    return () => {
      this.oneShotPlaybackEndListeners.delete(callback);
    };
  }

  public onInterrupted(callback: (source: string) => void): void {
    this.onInterruptedCallback = callback;
  }

  public onError(callback: (error: any) => void): void {
    this.onErrorCallback = callback;
  }

  public onStateChange(callback: (state: PlaybackState) => void): void {
    this.onStateChangeCallback = callback;
  }

  public onOutputLevel(callback: (level: number) => void): void {
    this.onOutputLevelCallback = callback;
  }

  // --- AUDIO METERING & VISUALIZER REACTIVITY (ZERO-GC) ---

  public fillFrequencyData(target: Uint8Array): boolean {
    if (!this.analyserNode || this.state !== 'PLAYING' || this.activeSourceNodes.size === 0) {
      return false;
    }
    try {
      this.analyserNode.getByteFrequencyData(target);
      return true;
    } catch {
      return false;
    }
  }

  public getNormalizedOutputLevel(): number {
    if (!this.analyserNode || !this.analyserDataArray || this.state !== 'PLAYING' || this.activeSourceNodes.size === 0) {
      this.smoothedLevel *= 0.85;
      if (this.smoothedLevel < 0.005) this.smoothedLevel = 0;
      return this.smoothedLevel;
    }

    try {
      this.analyserNode.getByteFrequencyData(this.analyserDataArray);
      let sum = 0;
      const bins = Math.min(48, this.analyserDataArray.length);
      for (let i = 0; i < bins; i++) {
        sum += this.analyserDataArray[i];
      }
      const raw = Math.min(1, sum / bins / 150);
      this.smoothedLevel += (raw - this.smoothedLevel) * 0.25;
      return this.smoothedLevel;
    } catch {
      return this.smoothedLevel * 0.85;
    }
  }

  public getOutputLevel(): number {
    const level = Math.min(100, Math.round(this.getNormalizedOutputLevel() * 100));
    this.onOutputLevelCallback?.(level);
    return level;
  }

  public getQueueLength(): number {
    return this.activeSourceNodes.size;
  }

  public getContextState(): string {
    return this.audioCtx?.state || 'uninitialized';
  }

  public getDiagnostics(): PlaybackDiagnostics {
    const ctx = this.audioCtx;
    return {
      state: this.state,
      queueLength: this.activeSourceNodes.size,
      chunksReceived: this.chunksReceived,
      chunksPlayed: this.chunksPlayed,
      chunksDropped: this.chunksDropped,
      audioContextState: ctx ? ctx.state : 'uninitialized',
      selectedDeviceId: this.selectedDeviceId,
      selectedDeviceLabel: this.selectedDeviceLabel,
      outputLevel: this.getOutputLevel(),
      isPlaying: this.isPlaying(),
      nextScheduledTime: this.nextScheduledTime,
      currentTime: ctx ? ctx.currentTime : 0,
    };
  }

  // --- HARDWARE OUTPUT DEVICE ROUTING ---

  public async init(): Promise<void> {
    if (this.isInitialized) return;
    this.isInitialized = true;
    await this.refreshDevices(false);
  }

  private loadSavedDevice(): void {
    try {
      const savedId = localStorage.getItem(this.STORAGE_KEY_ID);
      const savedLabel = localStorage.getItem(this.STORAGE_KEY_LABEL);
      if (savedId !== null) {
        this.selectedDeviceId = savedId;
      }
      if (savedLabel) {
        this.selectedDeviceLabel = savedLabel;
      }
    } catch {
      this.selectedDeviceId = '';
      this.selectedDeviceLabel = 'Default Windows Device';
    }
  }

  private persistSavedDevice(deviceId: string, label: string): void {
    try {
      localStorage.setItem(this.STORAGE_KEY_ID, deviceId);
      localStorage.setItem(this.STORAGE_KEY_LABEL, label);
    } catch {}
  }

  private setupDeviceChangeListener(): void {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices) return;
    try {
      navigator.mediaDevices.addEventListener('devicechange', async () => {
        console.log('[AudioPlaybackManager] Hardware audio device change detected');
        await this.refreshDevices(false);
      });
    } catch (e) {
      console.warn('[AudioPlaybackManager] devicechange listener warning:', e);
    }
  }

  public classifyDevice(label: string, isDefault: boolean): AudioDeviceType {
    if (isDefault) return 'default';
    const l = (label || '').toLowerCase();

    if (
      l.includes('hdmi') ||
      l.includes('display') ||
      l.includes('monitor') ||
      l.includes('tv') ||
      l.includes('television') ||
      l.includes('screen') ||
      l.includes('nvidia') ||
      l.includes('intel display') ||
      l.includes('amd high definition')
    ) {
      return 'hdmi';
    }

    if (
      l.includes('airpod') ||
      l.includes('headphone') ||
      l.includes('headset') ||
      l.includes('earphone') ||
      l.includes('buds') ||
      l.includes('wh-') ||
      l.includes('wf-') ||
      l.includes('bose') ||
      l.includes('sennheiser')
    ) {
      return 'headphones';
    }

    if (l.includes('bluetooth') || l.includes('hands-free') || l.includes('wireless')) {
      return 'bluetooth';
    }

    if (
      l.includes('speaker') ||
      l.includes('realtek') ||
      l.includes('conexant') ||
      l.includes('high definition audio') ||
      l.includes('sound')
    ) {
      return 'speaker';
    }

    return 'other';
  }

  public async refreshDevices(requestPermissionFirst: boolean = false): Promise<AudioOutputDevice[]> {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) {
      this.devices = [
        {
          deviceId: '',
          label: 'Default Windows Device',
          isDefault: true,
          type: 'default',
        },
      ];
      return this.devices;
    }

    try {
      if (requestPermissionFirst) {
        try {
          const tempStream = await navigator.mediaDevices.getUserMedia({ audio: true });
          tempStream.getTracks().forEach((track) => track.stop());
        } catch {}
      }

      const allDevices = await navigator.mediaDevices.enumerateDevices();
      const outputDevices = allDevices.filter((d) => d.kind === 'audiooutput');

      const formattedDevices: AudioOutputDevice[] = [];
      formattedDevices.push({
        deviceId: '',
        label: 'Default Windows Device',
        isDefault: true,
        type: 'default',
      });

      let unnamedSpeakerIndex = 1;
      for (const dev of outputDevices) {
        if (!dev.deviceId || dev.deviceId === 'default') continue;
        const rawLabel = dev.label.trim();
        const displayLabel = rawLabel || `Audio Output ${unnamedSpeakerIndex++}`;
        formattedDevices.push({
          deviceId: dev.deviceId,
          label: displayLabel,
          isDefault: false,
          type: this.classifyDevice(displayLabel, false),
          groupId: dev.groupId,
        });
      }

      this.devices = formattedDevices;

      if (this.selectedDeviceId !== '') {
        const isStillAvailable = this.devices.some((d) => d.deviceId === this.selectedDeviceId);
        if (!isStillAvailable) {
          console.warn(
            `[AudioPlaybackManager] Selected device "${this.selectedDeviceLabel}" disconnected; reverting to Default.`
          );
          await this.setOutputDevice('');
        }
      }

      this.notifyListeners();
      return this.devices;
    } catch (err) {
      console.warn('[AudioPlaybackManager] Device enumeration note:', err);
      this.devices = [
        {
          deviceId: '',
          label: 'Default Windows Device',
          isDefault: true,
          type: 'default',
        },
      ];
      return this.devices;
    }
  }

  public async setOutputDevice(deviceId: string): Promise<boolean> {
    this.selectedDeviceId = deviceId || '';

    const matched = this.devices.find((d) => d.deviceId === this.selectedDeviceId);
    if (matched) {
      this.selectedDeviceLabel = matched.label;
    } else if (this.selectedDeviceId === '') {
      this.selectedDeviceLabel = 'Default Windows Device';
    } else {
      this.selectedDeviceLabel = 'Selected Audio Device';
    }

    this.persistSavedDevice(this.selectedDeviceId, this.selectedDeviceLabel);
    console.log(`[AUDIO] Selected output: ${this.selectedDeviceLabel}`);

    let allSucceeded = true;
    for (const ctx of this.registeredContexts) {
      if (ctx.state === 'closed') {
        this.registeredContexts.delete(ctx);
        continue;
      }
      const ok = await this.applyToContext(ctx);
      if (!ok) allSucceeded = false;
    }

    this.notifyListeners();
    return allSucceeded;
  }

  public async applyToContext(ctx: AudioContext): Promise<boolean> {
    if (!ctx || ctx.state === 'closed') return false;

    if (typeof (ctx as any).setSinkId === 'function') {
      try {
        await (ctx as any).setSinkId(this.selectedDeviceId || '');
        return true;
      } catch (err: any) {
        console.warn(
          `[AudioPlaybackManager] Failed to apply sinkId "${this.selectedDeviceId}" to AudioContext:`,
          err?.message || err
        );

        if (this.selectedDeviceId !== '') {
          try {
            await (ctx as any).setSinkId('');
            this.selectedDeviceId = '';
            this.selectedDeviceLabel = 'Default Windows Device';
            this.persistSavedDevice('', 'Default Windows Device');
            this.notifyListeners();
            return true;
          } catch {}
        }
        return false;
      }
    }
    return false;
  }

  public registerAudioContext(ctx: AudioContext): () => void {
    if (!ctx) return () => {};
    this.registeredContexts.add(ctx);
    this.applyToContext(ctx).catch(() => {});
    return () => {
      this.registeredContexts.delete(ctx);
    };
  }

  public getDevices(): AudioOutputDevice[] {
    return [...this.devices];
  }

  public getSelectedDeviceId(): string {
    return this.selectedDeviceId;
  }

  public getSelectedDeviceLabel(): string {
    return this.selectedDeviceLabel;
  }

  public subscribe(listener: DeviceChangeListener): () => void {
    this.deviceListeners.add(listener);
    listener(this.getDevices(), this.selectedDeviceId);
    return () => {
      this.deviceListeners.delete(listener);
    };
  }

  private notifyListeners(): void {
    const devs = this.getDevices();
    const currentId = this.selectedDeviceId;
    this.deviceListeners.forEach((fn) => {
      try {
        fn(devs, currentId);
      } catch (e) {
        console.warn('[AudioPlaybackManager] Listener error:', e);
      }
    });
  }

  // --- BACKWARDS COMPATIBILITY METHODS ---
  public setMode(newMode: AudioMode): void {
    this.currentMode = newMode;
  }

  public getMode(): AudioMode {
    return this.currentMode;
  }

  public isLiveMode(): boolean {
    return this.currentMode === 'LIVE_NATIVE_AUDIO';
  }

  public setLiveSessionActive(active: boolean): void {
    this.setMode(active ? 'LIVE_NATIVE_AUDIO' : 'HTTP_GEMINI_TTS');
  }

  public isLiveSessionActive(): boolean {
    return this.currentMode === 'LIVE_NATIVE_AUDIO';
  }

  public canPlay(_source: AudioSource): boolean {
    return true;
  }

  public requestPlayback(source: AudioSource): boolean {
    this.activeSource = source;
    return true;
  }

  public notifyPlaybackEnd(source: AudioSource): void {
    if (this.activeSource === source) {
      this.activeSource = null;
    }
  }

  public getActiveSource(): AudioSource | null {
    return this.activeSource;
  }

  public onLiveAudioPlaybackStart(): boolean {
    return true;
  }

  public onLiveAudioPlaybackEnd(): void {
    this.notifyPlaybackEnd('GEMINI_LIVE');
  }

  public onTTSPlaybackStart(): boolean {
    return true;
  }

  public onTTSPlaybackEnd(): void {
    this.notifyPlaybackEnd('GEMINI_HTTP_TTS');
  }

  public registerTTSController(_callbacks: any): void {}
  public registerLiveOutputController(_callbacks: any): void {}
  public getAllowBrowserSpeechFallback(): boolean {
    return false;
  }
  public setAllowBrowserSpeechFallback(_allowed: boolean): void {}
}

export const audioPlaybackManager = AudioPlaybackManager.getInstance();
