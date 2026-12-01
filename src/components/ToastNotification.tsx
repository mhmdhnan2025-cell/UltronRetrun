import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  AlertCircle,
  Info,
  Loader2,
  X,
  Sliders,
  Sparkles,
} from 'lucide-react';
import { ToastItem, toastManager } from '../services/toastService';

export const ToastNotificationContainer: React.FC = () => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    const unsubscribe = toastManager.subscribe((currentToasts) => {
      setToasts(currentToasts);
    });
    return () => unsubscribe();
  }, []);

  if (toasts.length === 0) return null;

  return (
    <aside
      aria-label="System Notifications"
      aria-live="polite"
      className="fixed top-16 right-4 sm:right-6 z-50 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none transition-all"
    >
      {toasts.map((toast) => (
        <ToastCard key={toast.id} toast={toast} />
      ))}
    </aside>
  );
};

const ToastCard: React.FC<{ toast: ToastItem }> = ({ toast }) => {
  const [isExiting, setIsExiting] = useState(false);

  const handleDismiss = () => {
    setIsExiting(true);
    setTimeout(() => {
      toastManager.dismiss(toast.id);
    }, 180);
  };

  const getStyleAndIcon = () => {
    switch (toast.type) {
      case 'success':
        return {
          icon: <CheckCircle2 className="w-4 h-4 text-[#34C759] shrink-0" />,
          border: 'border-[#34C759]/30 bg-[#0c1c11]/90 shadow-[0_8px_24px_rgba(52,199,89,0.15)]',
          badgeText: 'Success',
          badgeClass: 'bg-[#34C759]/20 text-[#34C759]',
        };
      case 'error':
        return {
          icon: <AlertCircle className="w-4 h-4 text-[#FF3B30] shrink-0" />,
          border: 'border-[#FF3B30]/35 bg-[#200b0c]/90 shadow-[0_8px_24px_rgba(255,59,48,0.2)]',
          badgeText: 'Error',
          badgeClass: 'bg-[#FF3B30]/20 text-[#FF3B30]',
        };
      case 'running':
        return {
          icon: <Loader2 className="w-4 h-4 text-[#FF4E00] shrink-0 animate-spin" />,
          border: 'border-[#FF4E00]/30 bg-[#1f1008]/90 shadow-[0_8px_24px_rgba(255,78,0,0.15)]',
          badgeText: 'Executing',
          badgeClass: 'bg-[#FF4E00]/20 text-[#FF4E00]',
        };
      case 'info':
      default:
        return {
          icon: <Info className="w-4 h-4 text-sky-400 shrink-0" />,
          border: 'border-sky-500/30 bg-[#081523]/90 shadow-[0_8px_24px_rgba(56,189,248,0.15)]',
          badgeText: 'Status',
          badgeClass: 'bg-sky-500/20 text-sky-300',
        };
    }
  };

  const config = getStyleAndIcon();

  return (
    <div
      role="alert"
      id={`toast-${toast.id}`}
      className={`pointer-events-auto w-full p-3.5 rounded-2xl border backdrop-blur-xl transition-all duration-200 flex items-start gap-3 select-none ${
        config.border
      } ${
        isExiting
          ? 'opacity-0 translate-x-4 scale-95'
          : 'opacity-100 translate-x-0 scale-100 animate-in fade-in slide-in-from-right-4 duration-200'
      }`}
    >
      <div className="mt-0.5">{config.icon}</div>

      <div className="flex-1 min-w-0 pr-1">
        <div className="flex items-center gap-2 mb-0.5">
          {toast.title && (
            <span className="text-xs font-semibold text-white/95 leading-tight">
              {toast.title}
            </span>
          )}
          <span
            className={`text-[9px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded ${config.badgeClass}`}
          >
            {config.badgeText}
          </span>
        </div>
        <p className="text-xs text-white/80 font-normal leading-relaxed break-words">
          {toast.message}
        </p>
      </div>

      <button
        type="button"
        id={`btn-close-toast-${toast.id}`}
        onClick={handleDismiss}
        className="p-1 -mr-1 -mt-1 rounded-lg text-white/40 hover:text-white hover:bg-white/10 transition-colors"
        title="Dismiss notification"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
