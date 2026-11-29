'use client';

import { use } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Database, Server } from 'lucide-react';
import { api } from '@/lib/api';
import { formatDateTime, formatDuration, formatTime } from '@/lib/utils';
import { ConnectionBadge } from '@/components/ui/ConnectionBadge';

export default function ConnectionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);

  const connQuery = useQuery({
    queryKey: ['connection', id],
    queryFn: () => api.getConnection(id),
    refetchInterval: 5000,
  });

  const diagQuery = useQuery({
    queryKey: ['diagnostics'],
    queryFn: api.getDiagnostics,
    refetchInterval: 5000,
  });

  const conn = connQuery.data;
  const diag = diagQuery.data;

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6 lg:p-8">
      <div className="flex items-center gap-3 border-b border-slate-200 pb-5">
        <Link
          href="/connections"
          className="rounded-md border border-slate-300 bg-white p-1.5 text-slate-600 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            {conn?.label || 'Connection Diagnostics'}
          </h1>
          <p className="font-mono text-xs text-slate-500">{id}</p>
        </div>
        {conn && <ConnectionBadge status={conn.status} className="ml-auto" />}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Gateway Readiness</span>
            <Server className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-2 text-sm font-semibold text-emerald-700">
            {diag?.gatewayHealthy ? 'Healthy' : 'Unavailable'}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Uptime: {diag ? formatDuration(diag.uptimeSeconds) : '—'}
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Database ({diag?.dbProfile || 'sqlite'})</span>
            <Database className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-2 text-sm font-semibold text-emerald-700">
            {diag?.databaseHealthy ? 'Connected' : 'Error'}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Webhook Queue: {diag?.stats.pendingWebhooks ?? 0} pending ·{' '}
            {diag?.stats.deadLetterWebhooks ?? 0} dead-letter
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Reconnect Count</div>
          <div className="mt-2 text-2xl font-semibold text-slate-900">
            {conn?.reconnectAttempts ?? 0}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Last connected: {formatDateTime(conn?.lastConnectedAt)}
          </div>
        </div>
      </div>

      {conn && (
        <section className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">Provider Capabilities</h2>
          <div className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
            {Object.entries(conn.capabilities).map(([key, val]) => (
              <div key={key} className="rounded border border-slate-200 bg-slate-50 px-3 py-2">
                <div className="text-slate-500">{key}</div>
                <div className="mt-0.5 font-medium text-slate-900">
                  {Array.isArray(val) ? val.join(', ') : val ? 'Supported' : 'Unsupported'}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-3.5">
          <h2 className="text-sm font-semibold text-slate-900">Sanitized Audit Log</h2>
        </div>
        <div className="max-h-80 overflow-y-auto">
          {!diag?.auditLogs.length ? (
            <div className="p-6 text-center text-sm text-slate-500">No audit entries yet.</div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {diag.auditLogs.map((entry) => (
                <li key={entry.id} className="flex items-center justify-between gap-3 px-5 py-2.5 text-xs">
                  <div>
                    <span className="font-mono font-medium text-slate-800">{entry.action}</span>
                    <span className="ml-2 text-slate-500">
                      {entry.resourceType}:{entry.resourceId}
                    </span>
                  </div>
                  <span className="font-mono text-slate-400">{formatTime(entry.createdAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
