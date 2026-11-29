'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Inbox, MessageSquare, Plug, Send, ShieldAlert, Users } from 'lucide-react';
import { api } from '@/lib/api';
import { formatDateTime, formatTime, getDisplayName } from '@/lib/utils';
import { useConsole } from '@/components/providers/ConsoleProviders';
import { ConnectionBadge } from '@/components/ui/ConnectionBadge';

export default function OverviewPage() {
  const { connections, gatewayReachable } = useConsole();
  const primary = connections[0];

  const diagnosticsQuery = useQuery({
    queryKey: ['diagnostics'],
    queryFn: api.getDiagnostics,
    refetchInterval: 15_000,
  });

  const conversationsQuery = useQuery({
    queryKey: ['conversations', 'overview'],
    queryFn: () => api.listConversations(),
  });

  const stats = diagnosticsQuery.data?.stats;
  const recentAudit = diagnosticsQuery.data?.auditLogs.slice(0, 8) ?? [];
  const latestConversations = (conversationsQuery.data ?? []).slice(0, 5);

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6 lg:p-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Overview</h1>
          <p className="mt-1 text-sm text-slate-500">
            Live gateway telemetry, active provider connections, and recent tenant activity.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {primary && <ConnectionBadge status={primary.status} />}
          <Link
            href="/connections"
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Plug className="h-4 w-4 text-slate-500" />
            Connections
          </Link>
        </div>
      </div>

      {!gatewayReachable && (
        <div className="flex items-start gap-3 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <div>
            <p className="font-medium">Gateway unreachable</p>
            <p className="mt-0.5 text-rose-700">
              Start the gateway with <code className="rounded bg-rose-100 px-1 py-0.5">npm run dev</code>.
            </p>
          </div>
        </div>
      )}

      {gatewayReachable && primary && primary.status !== 'CONNECTED' && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-slate-200 bg-white p-5">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">No active provider session</h2>
            <p className="mt-1 text-sm text-slate-500">
              Connect a provider adapter (such as Baileys WhatsApp Web) to receive and send live messages.
            </p>
          </div>
          <Link
            href="/connections"
            className="inline-flex items-center gap-2 rounded-md bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800"
          >
            Open Connections
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Conversations" value={stats?.totalConversations ?? 0} icon={MessageSquare} />
        <StatCard label="Unread" value={stats?.unreadConversations ?? 0} icon={Inbox} />
        <StatCard label="Inbound Messages" value={stats?.incomingMessages ?? 0} icon={Users} />
        <StatCard label="Outbound Messages" value={stats?.outgoingMessages ?? 0} icon={Send} />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-lg border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-slate-900">Latest Conversations</h2>
            <Link href="/inbox" className="text-xs font-medium text-emerald-700 hover:underline">
              Open Inbox
            </Link>
          </div>
          {conversationsQuery.isLoading ? (
            <div className="space-y-3 p-5">
              <div className="h-10 animate-pulse rounded bg-slate-100" />
              <div className="h-10 animate-pulse rounded bg-slate-100" />
            </div>
          ) : latestConversations.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No conversations recorded yet.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {latestConversations.map((conv) => (
                <li key={conv.id}>
                  <Link
                    href={`/inbox?conversationId=${conv.id}`}
                    className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-slate-50"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-medium text-slate-900">
                          {getDisplayName(conv.contact)}
                        </span>
                        {conv.unreadCount > 0 && (
                          <span className="rounded-full bg-emerald-700 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                            {conv.unreadCount}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-xs text-slate-500">
                        {conv.lastMessage || 'No messages yet'}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs text-slate-400">
                      {formatDateTime(conv.lastMessageAt)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-lg border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-slate-900">Recent Audit Activity</h2>
            {primary && (
              <Link
                href={`/connections/${primary.id}`}
                className="text-xs font-medium text-emerald-700 hover:underline"
              >
                Diagnostics
              </Link>
            )}
          </div>
          {recentAudit.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">No audit entries yet.</div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {recentAudit.map((entry) => (
                <li key={entry.id} className="flex items-center justify-between gap-3 px-5 py-2.5 text-xs">
                  <div className="min-w-0">
                    <span className="font-mono text-slate-700">{entry.action}</span>
                    <span className="ml-2 text-slate-400">({entry.actor})</span>
                  </div>
                  <span className="shrink-0 font-mono text-slate-400">
                    {formatTime(entry.createdAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: number;
  icon: React.ComponentType<{ className?: string }>;
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-slate-500">{label}</span>
        <Icon className="h-4 w-4 text-slate-400" />
      </div>
      <div className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">{value}</div>
    </div>
  );
}
