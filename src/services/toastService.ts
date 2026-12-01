export type ToastType = 'success' | 'error' | 'info' | 'running';

export interface ToastItem {
  id: string;
  type: ToastType;
  title?: string;
  message: string;
  timestamp: number;
  duration?: number; // ms
}

type ToastListener = (toasts: ToastItem[]) => void;

class ToastManager {
  private toasts: ToastItem[] = [];
  private listeners: Set<ToastListener> = new Set();
  private timers: Map<string, any> = new Map();

  public subscribe(listener: ToastListener): () => void {
    this.listeners.add(listener);
    listener([...this.toasts]);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify() {
    const copy = [...this.toasts];
    this.listeners.forEach((fn) => fn(copy));
  }

  public showToast(options: {
    type?: ToastType;
    title?: string;
    message: string;
    duration?: number;
  }): string {
    const id = 'toast_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
    const duration = options.duration ?? (options.type === 'error' ? 5000 : 3500);

    const newToast: ToastItem = {
      id,
      type: options.type || 'info',
      title: options.title,
      message: options.message,
      timestamp: Date.now(),
      duration,
    };

    // Keep max 5 toasts visible at once to avoid crowding
    if (this.toasts.length >= 5) {
      const oldest = this.toasts[0];
      this.dismiss(oldest.id);
    }

    this.toasts.push(newToast);
    this.notify();

    if (duration > 0) {
      const timer = setTimeout(() => {
        this.dismiss(id);
      }, duration);
      this.timers.set(id, timer);
    }

    return id;
  }

  public success(message: string, title?: string, duration?: number): string {
    return this.showToast({ type: 'success', title, message, duration });
  }

  public error(message: string, title?: string, duration?: number): string {
    return this.showToast({ type: 'error', title, message, duration });
  }

  public info(message: string, title?: string, duration?: number): string {
    return this.showToast({ type: 'info', title, message, duration });
  }

  public warning(message: string, title?: string, duration?: number): string {
    return this.showToast({ type: 'info', title: title || 'Warning', message, duration });
  }

  public running(message: string, title?: string, duration?: number): string {
    return this.showToast({ type: 'running', title, message, duration });
  }

  public show(options: {
    type?: ToastType | 'warning';
    title?: string;
    message: string;
    duration?: number;
    durationMs?: number;
  }): string {
    const tType = options.type === 'warning' ? 'info' : (options.type || 'info');
    return this.showToast({
      type: tType as ToastType,
      title: options.title,
      message: options.message,
      duration: options.duration || options.durationMs,
    });
  }

  public dismiss(id: string): void {
    const timer = this.timers.get(id);
    if (timer) {
      clearTimeout(timer);
      this.timers.delete(id);
    }
    this.toasts = this.toasts.filter((t) => t.id !== id);
    this.notify();
  }

  public clearAll(): void {
    this.timers.forEach((timer) => clearTimeout(timer));
    this.timers.clear();
    this.toasts = [];
    this.notify();
  }
}

export const toastManager = new ToastManager();
