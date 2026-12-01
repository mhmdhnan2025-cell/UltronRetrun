// Centralized System Health & Connection Diagnostic Manager
// Verifies microphone, audio output, and network latency on startup and provides actionable status updates
import {
  SystemHealthState,
  MicrophoneHealth,
  AudioOutputHealth,
  NetworkLatencyHealth,
  HealthStatusLevel,
} from '../types';
import { audioOutputManager } from './audioOutputManager';

type HealthListener = (state: SystemHealthState) => void;

class SystemHealthManager {
  private static instance: SystemHealthManager | null = null;
  private listeners: Set<HealthListener> = new Set();
  private isChecking: boolean = false;
  private intervalTimer: any = null;
  private audioCtx: AudioContext | null = null;

  private state: SystemHealthState = {
    overall: 'checking',
    isChecking: true,
    lastChecked: 0,
    microphone: {
      status: 'checking',
      permission: 'checking',
      deviceName: 'Detecting...',
      deviceCount: 0,
      actionableTip: 'Checking microphone configuration...',
      canRequestPermission: true,
    },
    audioOutput: {
      status: 'checking',
      contextState: 'checking',
      deviceName: 'Detecting...',
      deviceCount: 0,
      actionableTip: 'Verifying audio playback output...',
      canTest: true,
    },
    network: {
      status: 'checking',
      latencyMs: null,
      quality: 'checking',
      actionableTip: 'Testing network round-trip time...',
    },
    summary: 'Diagnosing system health on startup...',
    actionRequired: false,
  };

  private constructor() {
    if (typeof window !== 'undefined') {
      this.setupBrowserListeners();
      // Kick off comprehensive health diagnostic on startup
      setTimeout(() => {
        this.verifyAll();
      }, 100);

      // Periodic gentle network latency check every 35 seconds
      this.intervalTimer = setInterval(() => {
        if (!this.isChecking) {
          this.verifyNetworkLatency();
        }
      }, 35000);
    }
  }

  public static getInstance(): SystemHealthManager {
    if (!SystemHealthManager.instance) {
      SystemHealthManager.instance = new SystemHealthManager();
    }
    return SystemHealthManager.instance;
  }

  public subscribe(listener: HealthListener): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  public getState(): SystemHealthState {
    return { ...this.state };
  }

  private notify() {
    const currentState = this.getState();
    for (const listener of this.listeners) {
      try {
        listener(currentState);
      } catch (err) {
        console.warn('[SYSTEM_HEALTH] Listener notification error:', err);
      }
    }
  }

  private setupBrowserListeners() {
    if (typeof window === 'undefined') return;

    // React if devices are plugged in or removed (headphones, USB mic, etc.)
    if (navigator.mediaDevices && typeof navigator.mediaDevices.addEventListener === 'function') {
      navigator.mediaDevices.addEventListener('devicechange', () => {
        console.log('[SYSTEM_HEALTH] Device change detected. Refreshing diagnostics...');
        this.verifyMicrophone();
        this.verifyAudioOutput();
      });
    }

    // Monitor online/offline events
    window.addEventListener('online', () => {
      console.log('[SYSTEM_HEALTH] Network back online.');
      this.verifyNetworkLatency();
    });

    window.addEventListener('offline', () => {
      console.log('[SYSTEM_HEALTH] Network went offline.');
      this.updateNetworkState({
        status: 'error',
        latencyMs: null,
        quality: 'offline',
        actionableTip: 'No internet connection. Reconnect to Wi-Fi or Ethernet.',
      });
    });

    // Detect first user interaction to resume audio context if suspended by autoplay policy
    const resumeOnGesture = () => {
      if (this.audioCtx && this.audioCtx.state === 'suspended') {
        this.audioCtx.resume().then(() => {
          this.verifyAudioOutput();
        });
      }
      window.removeEventListener('click', resumeOnGesture);
      window.removeEventListener('keydown', resumeOnGesture);
    };
    window.addEventListener('click', resumeOnGesture, { once: true });
    window.addEventListener('keydown', resumeOnGesture, { once: true });

    // Monitor microphone permission changes if supported
    if (navigator.permissions && navigator.permissions.query) {
      try {
        navigator.permissions.query({ name: 'microphone' as any }).then((perm) => {
          perm.onchange = () => {
            console.log('[SYSTEM_HEALTH] Microphone permission state changed to:', perm.state);
            this.verifyMicrophone();
          };
        }).catch(() => {
          // Permission query for mic not supported in some browsers; ignore
        });
      } catch {}
    }
  }

  /**
   * Performs an end-to-end verification of Microphone, Audio Output, and Network Latency.
   */
  public async verifyAll(): Promise<SystemHealthState> {
    if (this.isChecking) return this.state;
    this.isChecking = true;
    this.state.isChecking = true;
    this.notify();

    try {
      const [mic, audio, net] = await Promise.all([
        this.runMicrophoneCheck(),
        this.runAudioOutputCheck(),
        this.runNetworkLatencyCheck(),
      ]);

      this.state.microphone = mic;
      this.state.audioOutput = audio;
      this.state.network = net;
      this.state.lastChecked = Date.now();
      this.computeOverallSummary();
    } catch (err) {
      console.warn('[SYSTEM_HEALTH] Error during diagnostic run:', err);
    } finally {
      this.isChecking = false;
      this.state.isChecking = false;
      this.notify();
    }

    return this.getState();
  }

  /**
   * Verifies Microphone hardware and permissions.
   */
  public async verifyMicrophone(): Promise<MicrophoneHealth> {
    const mic = await this.runMicrophoneCheck();
    this.state.microphone = mic;
    this.computeOverallSummary();
    this.notify();
    return mic;
  }

  /**
   * Verifies Audio Output Context and playback capabilities.
   */
  public async verifyAudioOutput(): Promise<AudioOutputHealth> {
    const audio = await this.runAudioOutputCheck();
    this.state.audioOutput = audio;
    this.computeOverallSummary();
    this.notify();
    return audio;
  }

  /**
   * Verifies Network Latency to the companion server.
   */
  public async verifyNetworkLatency(): Promise<NetworkLatencyHealth> {
    const net = await this.runNetworkLatencyCheck();
    this.state.network = net;
    this.computeOverallSummary();
    this.notify();
    return net;
  }

  // --- Internal Check Implementations ---

  private async runMicrophoneCheck(): Promise<MicrophoneHealth> {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices) {
      return {
        status: 'error',
        permission: 'unsupported',
        deviceName: 'Unsupported',
        deviceCount: 0,
        actionableTip: 'MediaDevices API not supported in this browser.',
        canRequestPermission: false,
      };
    }

    let permState: 'granted' | 'prompt' | 'denied' | 'unsupported' = 'prompt';

    if (navigator.permissions && navigator.permissions.query) {
      try {
        const result = await navigator.permissions.query({ name: 'microphone' as any });
        permState = result.state as 'granted' | 'prompt' | 'denied';
      } catch {
        // Fallback: will detect via enumerateDevices / getUserMedia
      }
    }

    let inputDevices: MediaDeviceInfo[] = [];
    try {
      const allDevices = await navigator.mediaDevices.enumerateDevices();
      inputDevices = allDevices.filter((d) => d.kind === 'audioinput');
    } catch (e) {
      console.warn('[SYSTEM_HEALTH] Enumerate devices notice:', e);
    }

    const deviceCount = inputDevices.length;
    const hasLabeledDevice = inputDevices.some((d) => d.label && d.label.trim().length > 0);
    const activeLabel = inputDevices.find((d) => d.label)?.label || (deviceCount > 0 ? 'Default Input Microphone' : 'None Detected');

    // If device labels are visible, permission is definitely granted in browser policy
    if (hasLabeledDevice) {
      permState = 'granted';
    }

    if (deviceCount === 0) {
      return {
        status: 'error',
        permission: permState,
        deviceName: 'No Microphone Detected',
        deviceCount: 0,
        actionableTip: 'No microphone found. Please connect a microphone or headset.',
        canRequestPermission: true,
      };
    }

    if (permState === 'denied') {
      return {
        status: 'error',
        permission: 'denied',
        deviceName: activeLabel,
        deviceCount,
        actionableTip: 'Microphone is blocked. Click the lock/tune icon in your browser URL bar to allow microphone access.',
        canRequestPermission: false,
      };
    }

    if (permState === 'prompt' && !hasLabeledDevice) {
      return {
        status: 'warning',
        permission: 'prompt',
        deviceName: activeLabel,
        deviceCount,
        actionableTip: 'Microphone permission required for voice interaction. Click to grant access.',
        canRequestPermission: true,
      };
    }

    return {
      status: 'healthy',
      permission: 'granted',
      deviceName: activeLabel,
      deviceCount,
      actionableTip: `Microphone ready (${activeLabel}).`,
      canRequestPermission: false,
    };
  }

  private async runAudioOutputCheck(): Promise<AudioOutputHealth> {
    if (typeof window === 'undefined') {
      return {
        status: 'error',
        contextState: 'unsupported',
        deviceName: 'Unavailable',
        deviceCount: 0,
        actionableTip: 'Audio output unavailable in this environment.',
        canTest: false,
      };
    }

    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) {
      return {
        status: 'error',
        contextState: 'unsupported',
        deviceName: 'Web Audio Unsupported',
        deviceCount: 0,
        actionableTip: 'Web Audio API is not supported in this browser.',
        canTest: false,
      };
    }

    // Ensure we have an active or test AudioContext
    if (!this.audioCtx || this.audioCtx.state === 'closed') {
      try {
        this.audioCtx = new AudioContextClass();
      } catch (err) {
        console.warn('[SYSTEM_HEALTH] AudioContext initialization failed:', err);
      }
    }

    const contextState = this.audioCtx?.state || 'suspended';

    // Retrieve active device from centralized audioOutputManager
    let outputDeviceName = 'Default Windows Audio Device';
    let outputDeviceCount = 1;
    try {
      const devList = audioOutputManager.getDevices();
      outputDeviceCount = Math.max(1, devList.length);
      const selectedLabel = audioOutputManager.getSelectedDeviceLabel();
      if (selectedLabel) {
        outputDeviceName = selectedLabel;
      }
    } catch {}

    if (contextState === 'suspended') {
      return {
        status: 'warning',
        contextState: 'suspended',
        deviceName: outputDeviceName,
        deviceCount: outputDeviceCount,
        actionableTip: 'Audio output suspended by browser autoplay policy. Click "Enable Audio" or anywhere on screen to activate sound.',
        canTest: true,
      };
    }

    return {
      status: 'healthy',
      contextState: 'running',
      deviceName: outputDeviceName,
      deviceCount: outputDeviceCount,
      actionableTip: `Audio output active and ready (${outputDeviceName}).`,
      canTest: true,
    };
  }

  private async runNetworkLatencyCheck(): Promise<NetworkLatencyHealth> {
    if (typeof window === 'undefined') {
      return {
        status: 'error',
        latencyMs: null,
        quality: 'offline',
        actionableTip: 'Network check unavailable in offline environment.',
      };
    }

    if (!navigator.onLine) {
      return {
        status: 'error',
        latencyMs: null,
        quality: 'offline',
        actionableTip: 'Device is offline. Check your Wi-Fi or ethernet connection.',
      };
    }

    try {
      const start = performance.now();
      const response = await fetch(`/api/health?t=${Date.now()}`, {
        method: 'GET',
        cache: 'no-store',
      });
      const end = performance.now();

      if (!response.ok) {
        return {
          status: 'error',
          latencyMs: null,
          quality: 'offline',
          actionableTip: `Server returned status ${response.status}. Ensure backend server is operational.`,
        };
      }

      const latencyMs = Math.max(1, Math.round(end - start));

      if (latencyMs <= 75) {
        return {
          status: 'healthy',
          latencyMs,
          quality: 'optimal',
          actionableTip: `Optimal connection (${latencyMs}ms latency). Voice stream will be ultra-responsive.`,
        };
      } else if (latencyMs <= 180) {
        return {
          status: 'healthy',
          latencyMs,
          quality: 'good',
          actionableTip: `Good connection (${latencyMs}ms latency). Voice interaction is stable.`,
        };
      } else if (latencyMs <= 350) {
        return {
          status: 'warning',
          latencyMs,
          quality: 'moderate',
          actionableTip: `Moderate latency (${latencyMs}ms). Voice responses may experience slight delay.`,
        };
      } else {
        return {
          status: 'warning',
          latencyMs,
          quality: 'poor',
          actionableTip: `High latency (${latencyMs}ms). Check connection strength or reduce background downloads.`,
        };
      }
    } catch (err: any) {
      return {
        status: 'error',
        latencyMs: null,
        quality: 'offline',
        actionableTip: 'Cannot connect to companion server. Verify backend status on port 3000.',
      };
    }
  }

  // --- Interactive Actions ---

  /**
   * Prompts user for microphone permission directly and updates state.
   */
  public async requestMicrophonePermission(): Promise<boolean> {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      return false;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      // Stop tracks immediately so mic indicator does not linger
      stream.getTracks().forEach((track) => track.stop());
      await this.verifyMicrophone();
      return true;
    } catch (err) {
      console.warn('[SYSTEM_HEALTH] Microphone request was rejected or failed:', err);
      await this.verifyMicrophone();
      return false;
    }
  }

  /**
   * Plays a pleasant dual-tone acoustic chime to verify audio output and resume context.
   */
  public async testAudioOutput(): Promise<boolean> {
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContextClass) return false;

      if (!this.audioCtx || this.audioCtx.state === 'closed') {
        this.audioCtx = new AudioContextClass();
      }

      if (this.audioCtx.state === 'suspended') {
        await this.audioCtx.resume();
      }

      const ctx = this.audioCtx;
      const now = ctx.currentTime;

      // Create chime chord: C5 (523Hz) -> E5 (659Hz) -> G5 (784Hz)
      const notes = [523.25, 659.25, 783.99];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.08);

        gain.gain.setValueAtTime(0, now + idx * 0.08);
        gain.gain.linearRampToValueAtTime(0.08, now + idx * 0.08 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.08 + 0.35);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now + idx * 0.08);
        osc.stop(now + idx * 0.08 + 0.4);
      });

      await this.verifyAudioOutput();
      return true;
    } catch (err) {
      console.warn('[SYSTEM_HEALTH] Audio output test failed:', err);
      return false;
    }
  }

  private updateNetworkState(update: Partial<NetworkLatencyHealth>) {
    this.state.network = {
      ...this.state.network,
      ...update,
    };
    this.computeOverallSummary();
    this.notify();
  }

  private computeOverallSummary() {
    const { microphone, audioOutput, network } = this.state;

    // Determine overall health status
    let overall: HealthStatusLevel = 'healthy';
    let actionRequired = false;
    let primaryAction: SystemHealthState['primaryAction'] = undefined;
    let summary = 'All Systems Operational';

    if (microphone.status === 'error' || audioOutput.status === 'error' || network.status === 'error') {
      overall = 'error';
      actionRequired = true;

      if (network.status === 'error') {
        summary = 'Server Connection Offline';
        primaryAction = { type: 'retry_network', label: 'Retry Connection' };
      } else if (microphone.status === 'error') {
        summary = microphone.permission === 'denied' ? 'Microphone Blocked' : 'No Microphone Detected';
        if (microphone.canRequestPermission) {
          primaryAction = { type: 'request_mic', label: 'Enable Mic' };
        }
      } else if (audioOutput.status === 'error') {
        summary = 'Audio Output Unavailable';
        primaryAction = { type: 'resume_audio', label: 'Test Audio' };
      }
    } else if (microphone.status === 'warning' || audioOutput.status === 'warning' || network.status === 'warning') {
      overall = 'warning';
      actionRequired = true;

      if (audioOutput.contextState === 'suspended') {
        summary = 'Audio Output Paused';
        primaryAction = { type: 'resume_audio', label: 'Enable Audio' };
      } else if (microphone.permission === 'prompt') {
        summary = 'Microphone Permission Needed';
        primaryAction = { type: 'request_mic', label: 'Allow Mic' };
      } else if (network.status === 'warning') {
        summary = `High Latency (${network.latencyMs}ms)`;
        primaryAction = { type: 'retry_network', label: 'Re-test Ping' };
      }
    } else if (microphone.status === 'checking' || audioOutput.status === 'checking' || network.status === 'checking') {
      overall = 'checking';
      summary = 'Verifying System Health...';
    } else {
      overall = 'healthy';
      actionRequired = false;
      const latencyStr = network.latencyMs ? `${network.latencyMs}ms` : 'Ready';
      summary = `All Systems Operational (${latencyStr})`;
    }

    this.state.overall = overall;
    this.state.summary = summary;
    this.state.actionRequired = actionRequired;
    this.state.primaryAction = primaryAction;
  }
}

export const systemHealthManager = SystemHealthManager.getInstance();
