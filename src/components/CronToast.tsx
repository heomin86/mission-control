'use client';

import { useState, useEffect, useCallback } from 'react';
import { X } from 'lucide-react';
import { useSocket } from '@/hooks/useSocket';

interface CronToastItem {
  id: string;
  type: 'start' | 'complete' | 'failed';
  cron_name: string;
  cron_id: string;
  timestamp: string;
  duration_ms?: number;
  error?: string | null;
}

const MAX_TOASTS = 5;

export function CronToast() {
  const [toasts, setToasts] = useState<CronToastItem[]>([]);
  const socket = useSocket();

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    if (!socket) return;

    const handleCronEvent = (event: CronToastItem) => {
      const toastId = `${event.cron_id}-${event.type}-${Date.now()}`;
      const toast = { ...event, id: toastId };

      setToasts((prev) => {
        const updated = [toast, ...prev];
        return updated.slice(0, MAX_TOASTS);
      });

      // Auto-dismiss after 3 seconds
      setTimeout(() => {
        removeToast(toastId);
      }, 3000);
    };

    socket.on('cron:event', handleCronEvent);
    return () => {
      socket.off('cron:event', handleCronEvent);
    };
  }, [socket, removeToast]);

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 pointer-events-none">
      {toasts.map((toast) => {
        const bgClass =
          toast.type === 'start'
            ? 'border-mc-accent bg-mc-accent/10'
            : toast.type === 'complete'
            ? 'border-mc-accent-green bg-mc-accent-green/10'
            : 'border-mc-accent-red bg-mc-accent-red/10';

        const icon =
          toast.type === 'start' ? '🟢' : toast.type === 'complete' ? '✅' : '🔴';

        const label =
          toast.type === 'start'
            ? 'Started'
            : toast.type === 'complete'
            ? 'Completed'
            : 'Failed';

        return (
          <div
            key={toast.id}
            className={`
              pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-lg border
              bg-mc-bg-secondary shadow-lg min-w-[300px] max-w-[400px]
              animate-slide-in ${bgClass}
            `}
          >
            <span className="text-lg">{icon}</span>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium text-mc-text truncate">
                {toast.cron_name}
              </div>
              <div className="text-xs text-mc-text-secondary">
                {label}
                {toast.duration_ms != null && ` · ${(toast.duration_ms / 1000).toFixed(1)}s`}
              </div>
            </div>
            <button
              onClick={() => removeToast(toast.id)}
              className="text-mc-text-secondary hover:text-mc-text p-1"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
