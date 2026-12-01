// Unified Screen Awareness Capture Service (Browser & Electron)
import { DesktopMediaSource } from '../types';

/**
 * Detects whether the application is running inside an Electron desktop container
 */
export function isElectron(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.electronAPI?.isElectron) return true;
  if (typeof (window as any).process === 'object' && (window as any).process?.versions?.electron) return true;
  if (navigator.userAgent.toLowerCase().includes(' electron/')) return true;
  return false;
}

export interface StreamStartOptions {
  sourceId?: string;
  sourceName?: string;
  frameRate?: number;
  width?: number;
  height?: number;
}

/**
 * ScreenCaptureService
 * Provides a unified MediaStream capture interface for both Web Browser
 * and Electron environments using Electron IPC to bridge desktopCapturer.
 */
export class ScreenCaptureService {
  private displayStream: MediaStream | null = null;
  private videoElement: HTMLVideoElement | null = null;
  private canvasElement: HTMLCanvasElement | null = null;
  private intervalId: any = null;
  private isCapturing: boolean = false;
  private frameCount: number = 0;
  private onFrameCallback: ((base64Jpeg: string) => void) | null = null;
  private onStoppedCallback: (() => void) | null = null;
  private activeSourceId: string | null = null;
  private activeSourceName: string | null = null;

  /**
   * Retrieves available screen and window sources via Electron IPC bridge
   */
  async getElectronSources(): Promise<DesktopMediaSource[]> {
    if (!isElectron() || !window.electronAPI?.getDesktopSources) {
      console.warn('[Vision] Capture error: Not in an Electron environment or electronAPI missing');
      return [];
    }

    console.log('[Vision] Electron capture requested');

    try {
      const sources = await window.electronAPI.getDesktopSources({
        types: ['screen', 'window'],
        thumbnailSize: { width: 320, height: 180 },
        fetchWindowIcons: true,
      });

      console.log(`[Vision] Sources received (${sources.length} sources available)`);
      return sources;
    } catch (err: any) {
      console.warn('[Vision] Capture error:', err?.message || err);
      throw err;
    }
  }

  /**
   * Standard MediaStream Acquisition Interface
   * Maintains the exact same MediaStream interface across environments:
   * - In Browser: Invokes navigator.mediaDevices.getDisplayMedia
   * - In Electron: Invokes desktopCapturer via IPC and returns a standard MediaStream
   */
  async getDisplayMedia(options?: StreamStartOptions): Promise<MediaStream> {
    if (isElectron()) {
      return await this.getElectronMediaStream(options?.sourceId, options?.sourceName, options);
    }
    return await this.getBrowserMediaStream(options);
  }

  /**
   * Browser-specific MediaStream acquisition using getDisplayMedia
   */
  async getBrowserMediaStream(options?: StreamStartOptions): Promise<MediaStream> {
    console.log('[Vision] Browser capture started');

    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          frameRate: { max: options?.frameRate || 5 },
          width: { max: options?.width || 1280 },
          height: { max: options?.height || 720 },
        },
        audio: false,
      } as any);

      return stream;
    } catch (err: any) {
      console.warn('[Vision] Capture error:', err?.message || err);
      throw err;
    }
  }

  /**
   * Electron-specific desktopCapturer MediaStream acquisition using IPC bridge
   * Produces a native MediaStream matching the browser getDisplayMedia output
   */
  async getElectronMediaStream(
    sourceId?: string,
    sourceName?: string,
    options?: StreamStartOptions
  ): Promise<MediaStream> {
    console.log('[Vision] Electron capture requested');

    try {
      let chosenSourceId = sourceId;
      let chosenSourceName = sourceName;

      // If no explicit source provided, query available desktop sources and pick primary
      if (!chosenSourceId) {
        const sources = await this.getElectronSources();
        if (sources.length === 0) {
          throw new Error('No desktop screens or windows available to capture in Electron');
        }
        const primary = sources.find((s) => s.isScreen) || sources[0];
        chosenSourceId = primary.id;
        chosenSourceName = primary.name;
      }

      console.log(`[Vision] Source selected: ${chosenSourceName || chosenSourceId}`);

      // Notify Electron main process via IPC to set pending source
      if (window.electronAPI?.selectDesktopSource) {
        try {
          await window.electronAPI.selectDesktopSource(chosenSourceId);
        } catch (ipcErr: any) {
          console.warn('[Vision] Warning setting pending source via IPC:', ipcErr?.message || ipcErr);
        }
      }

      let stream: MediaStream | null = null;
      const maxFps = options?.frameRate || 5;
      const maxWidth = options?.width || 1280;
      const maxHeight = options?.height || 720;

      // Strategy 1: Standard Electron getUserMedia with chromeMediaSource constraint
      try {
        const constraints: any = {
          audio: false,
          video: {
            mandatory: {
              chromeMediaSource: 'desktop',
              chromeMediaSourceId: chosenSourceId,
              maxFrameRate: maxFps,
              maxWidth,
              maxHeight,
            },
          },
        };

        stream = await (navigator.mediaDevices as any).getUserMedia(constraints);
      } catch (userMediaErr: any) {
        console.warn('[Vision] getUserMedia desktop constraint fallback:', userMediaErr?.message || userMediaErr);

        // Strategy 2: Electron setDisplayMediaRequestHandler fallback
        stream = await navigator.mediaDevices.getDisplayMedia({
          video: {
            frameRate: { max: maxFps },
            width: { max: maxWidth },
            height: { max: maxHeight },
          },
          audio: false,
        } as any);
      }

      if (!stream) {
        throw new Error('Could not acquire MediaStream from selected Electron source');
      }

      this.activeSourceId = chosenSourceId;
      this.activeSourceName = chosenSourceName || null;

      return stream;
    } catch (err: any) {
      console.warn('[Vision] Capture error:', err?.message || err);
      throw err;
    }
  }

  /**
   * Starts real-time screen awareness streaming
   * Maintains identical interface whether running in Browser or Electron
   */
  async startStreaming(
    onFrame: (base64Jpeg: string) => void,
    onStopped?: () => void,
    options?: StreamStartOptions
  ): Promise<boolean> {
    if (this.isCapturing) {
      this.stop();
    }

    try {
      const stream = await this.getDisplayMedia(options);
      return await this.attachStreamAndStart(stream, onFrame, onStopped);
    } catch (err: any) {
      console.warn('[Vision] Capture error:', err?.message || err);
      this.stop();
      return false;
    }
  }

  /**
   * Direct browser streaming method
   */
  async startBrowserStreaming(
    onFrame: (base64Jpeg: string) => void,
    onStopped?: () => void
  ): Promise<boolean> {
    try {
      const stream = await this.getBrowserMediaStream();
      return await this.attachStreamAndStart(stream, onFrame, onStopped);
    } catch (err: any) {
      console.warn('[Vision] Capture error:', err?.message || err);
      this.stop();
      return false;
    }
  }

  /**
   * Direct Electron streaming method using selected source
   */
  async startElectronStreaming(
    sourceId: string,
    onFrame: (base64Jpeg: string) => void,
    onStopped?: () => void,
    sourceName?: string
  ): Promise<boolean> {
    try {
      const stream = await this.getElectronMediaStream(sourceId, sourceName);
      return await this.attachStreamAndStart(stream, onFrame, onStopped);
    } catch (err: any) {
      console.warn('[Vision] Capture error:', err?.message || err);
      this.stop();
      return false;
    }
  }

  /**
   * Shared Vision pipeline: attaches any standard MediaStream, renders to canvas, emits 1 FPS JPEGs
   */
  async attachStreamAndStart(
    stream: MediaStream,
    onFrame: (base64Jpeg: string) => void,
    onStopped?: () => void
  ): Promise<boolean> {
    this.displayStream = stream;
    this.onFrameCallback = onFrame;
    this.onStoppedCallback = onStopped || null;
    this.frameCount = 0;

    this.videoElement = document.createElement('video');
    this.videoElement.srcObject = this.displayStream;
    this.videoElement.muted = true;
    this.videoElement.playsInline = true;
    await this.videoElement.play();

    this.canvasElement = document.createElement('canvas');
    this.canvasElement.width = 960;
    this.canvasElement.height = 540;

    this.isCapturing = true;
    console.log('[Vision] Capture started');

    // Handle user stopping screen share from OS / browser bar / window close
    const videoTrack = this.displayStream.getVideoTracks()[0];
    if (videoTrack) {
      videoTrack.onended = () => {
        console.log('[Vision] Capture track ended by OS or window close');
        this.stop();
        if (this.onStoppedCallback) {
          this.onStoppedCallback();
        }
      };
    }

    // Stream frames at 1 FPS (optimal balance for Gemini Live latency and quality)
    this.intervalId = setInterval(() => {
      if (!this.isCapturing || !this.videoElement || !this.canvasElement) return;

      const ctx = this.canvasElement.getContext('2d');
      if (!ctx) return;

      try {
        ctx.drawImage(
          this.videoElement,
          0,
          0,
          this.canvasElement.width,
          this.canvasElement.height
        );

        // Quality 0.65 JPEG for low latency streaming
        const base64Data = this.canvasElement.toDataURL('image/jpeg', 0.65);
        const cleanBase64 = base64Data.replace(/^data:image\/jpeg;base64,/, '');

        this.frameCount++;
        console.log(`[Vision] Frame received (frame #${this.frameCount})`);

        if (this.onFrameCallback) {
          this.onFrameCallback(cleanBase64);
        }
      } catch (frameErr: any) {
        console.warn('[Vision] Capture error extracting frame:', frameErr?.message || frameErr);
      }
    }, 1000);

    return true;
  }

  /**
   * Captures a single snapshot of the screen for Vision tool analysis
   */
  async captureSnapshot(sourceId?: string): Promise<string | null> {
    if (this.isCapturing && this.videoElement && this.canvasElement) {
      const ctx = this.canvasElement.getContext('2d');
      if (!ctx) return null;
      ctx.drawImage(this.videoElement, 0, 0, this.canvasElement.width, this.canvasElement.height);
      return this.canvasElement.toDataURL('image/jpeg', 0.85);
    }

    // Prompt for temporary capture if not currently streaming
    try {
      const tempStream = await this.getDisplayMedia({ sourceId });
      if (!tempStream) return null;

      const video = document.createElement('video');
      video.srcObject = tempStream;
      video.muted = true;
      video.playsInline = true;
      await video.play();

      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth || 1280;
      canvas.height = video.videoHeight || 720;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(video, 0, 0, canvas.width, canvas.height);

      const dataUrl = canvas.toDataURL('image/jpeg', 0.85);

      // Clean up tracks immediately
      tempStream.getTracks().forEach((t) => t.stop());
      video.srcObject = null;

      return dataUrl;
    } catch (e: any) {
      console.warn('[Vision] Capture error taking snapshot:', e?.message || e);
      return null;
    }
  }

  /**
   * Returns the currently active standard MediaStream (or null if inactive)
   */
  getStream(): MediaStream | null {
    return this.displayStream;
  }

  /**
   * Returns video tracks from the active MediaStream
   */
  getVideoTracks(): MediaStreamTrack[] {
    return this.displayStream ? this.displayStream.getVideoTracks() : [];
  }

  get isActive(): boolean {
    return this.isCapturing;
  }

  get activeSource(): { id: string | null; name: string | null } {
    return {
      id: this.activeSourceId,
      name: this.activeSourceName,
    };
  }

  /**
   * Stops screen capture, terminates MediaStream tracks, and cleans up memory
   */
  stop(): void {
    if (this.isCapturing) {
      console.log('[Vision] Capture stopped');
    }

    this.isCapturing = false;
    this.frameCount = 0;
    this.activeSourceId = null;
    this.activeSourceName = null;

    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }

    if (this.displayStream) {
      this.displayStream.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // Ignored
        }
      });
      this.displayStream = null;
    }

    if (this.videoElement) {
      this.videoElement.pause?.();
      this.videoElement.srcObject = null;
      this.videoElement = null;
    }

    this.canvasElement = null;
  }
}
