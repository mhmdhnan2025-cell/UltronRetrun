// Frontend client for the Python Windows Automation Service Bridge

export interface PythonBridgeHealth {
  online: boolean;
  url: string;
  platform: string;
  isWindows: boolean;
  version?: string;
  toolsCount?: number;
  latencyMs?: number;
  lastChecked: number;
  error?: string | null;
}

export interface WindowInfo {
  hwnd: number;
  title: string;
  process: string;
  pid?: number;
  bounds?: { x: number; y: number; width: number; height: number };
  is_minimized?: boolean;
  is_maximized?: boolean;
}

export interface ProcessInfo {
  pid: number;
  name: string;
  cpu_percent: number;
  memory_mb: number;
  status: string;
}

export interface SystemTelemetry {
  os?: {
    system: string;
    release: string;
    version: string;
    hostname: string;
    uptime_minutes: number;
  };
  cpu?: {
    usage_percent: number;
    count_physical: number;
    count_logical: number;
  };
  memory?: {
    total_gb: number;
    used_gb: number;
    free_gb: number;
    percent: number;
  };
  disk?: Array<{
    device: string;
    mount: string;
    total_gb: number;
    free_gb: number;
    percent: number;
  }>;
  battery?: {
    percent: number;
    power_plugged: boolean;
  } | null;
  network?: {
    connected: boolean;
    bytes_sent_mb: number;
    bytes_recv_mb: number;
  };
}

export class PythonBridgeClient {
  /**
   * Checks health of the Python Windows automation service
   */
  static async checkHealth(): Promise<PythonBridgeHealth> {
    try {
      const res = await fetch('/api/python/health');
      if (res.ok) {
        return await res.json();
      }
      return {
        online: false,
        url: 'http://127.0.0.1:5005',
        platform: 'unknown',
        isWindows: false,
        lastChecked: Date.now(),
        error: `HTTP ${res.status}`,
      };
    } catch (e: any) {
      return {
        online: false,
        url: 'http://127.0.0.1:5005',
        platform: 'unknown',
        isWindows: false,
        lastChecked: Date.now(),
        error: e.message || 'Connection failed',
      };
    }
  }

  /**
   * Executes a Python Windows tool via the server proxy
   */
  static async executeTool(
    tool: string,
    args: Record<string, any> = {}
  ): Promise<{ success: boolean; message: string; data?: any; error?: string }> {
    try {
      const res = await fetch('/api/python/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tool, args }),
      });
      return await res.json();
    } catch (e: any) {
      return {
        success: false,
        message: `Failed to communicate with Windows backend: ${e.message}`,
        error: e.message,
      };
    }
  }

  /**
   * Gets list of open windows from Windows OS
   */
  static async getWindows(): Promise<WindowInfo[]> {
    try {
      const res = await fetch('/api/python/windows');
      if (res.ok) {
        const data = await res.json();
        return data.data?.windows || data.windows || [];
      }
    } catch (e) {
      console.warn('Failed to fetch windows:', e);
    }
    return [];
  }

  /**
   * Gets list of active processes
   */
  static async getProcesses(): Promise<ProcessInfo[]> {
    try {
      const res = await fetch('/api/python/processes');
      if (res.ok) {
        const data = await res.json();
        return data.data?.processes || data.processes || [];
      }
    } catch (e) {
      console.warn('Failed to fetch processes:', e);
    }
    return [];
  }

  /**
   * Gets system telemetry (CPU, RAM, Disk, Battery)
   */
  static async getSystemTelemetry(): Promise<SystemTelemetry | null> {
    try {
      const res = await fetch('/api/python/system');
      if (res.ok) {
        const data = await res.json();
        return data.data || data;
      }
    } catch (e) {
      console.warn('Failed to fetch system telemetry:', e);
    }
    return null;
  }

  /**
   * Takes a desktop screenshot
   */
  static async getScreenshot(): Promise<string | null> {
    try {
      const res = await fetch('/api/python/screenshot');
      if (res.ok) {
        const data = await res.json();
        return data.data?.image_base64 || null;
      }
    } catch (e) {
      console.warn('Failed to capture screenshot:', e);
    }
    return null;
  }
}
