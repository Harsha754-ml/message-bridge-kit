'use client';

import type { ConnectionStatus } from '@messagebridge/contracts';
import { cn } from '@/lib/utils';

const STATUS_STYLES: Record<ConnectionStatus, { label: string; dot: string; badge: string }> = {
  CONNECTED: {
    label: 'Connected',
    dot: 'bg-emerald-600',
    badge: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  QR_REQUIRED: {
    label: 'QR Required',
    dot: 'bg-amber-500 animate-pulse',
    badge: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  INITIALIZING: {
    label: 'Initializing',
    dot: 'bg-sky-500 animate-pulse',
    badge: 'bg-sky-50 text-sky-800 border-sky-200',
  },
  CONNECTING: {
    label: 'Connecting',
    dot: 'bg-sky-500 animate-pulse',
    badge: 'bg-sky-50 text-sky-800 border-sky-200',
  },
  RECONNECTING: {
    label: 'Reconnecting',
    dot: 'bg-amber-500 animate-pulse',
    badge: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  DISCONNECTED: {
    label: 'Disconnected',
    dot: 'bg-slate-400',
    badge: 'bg-slate-100 text-slate-700 border-slate-200',
  },
  LOGGED_OUT: {
    label: 'Logged Out',
    dot: 'bg-slate-400',
    badge: 'bg-slate-100 text-slate-700 border-slate-200',
  },
  ERROR: {
    label: 'Error',
    dot: 'bg-rose-600',
    badge: 'bg-rose-50 text-rose-800 border-rose-200',
  },
};

export function ConnectionBadge({
  status,
  className,
}: {
  status: ConnectionStatus;
  className?: string;
}) {
  const cfg = STATUS_STYLES[status] || STATUS_STYLES.DISCONNECTED;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium',
        cfg.badge,
        className,
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', cfg.dot)} />
      {cfg.label}
    </span>
  );
}
