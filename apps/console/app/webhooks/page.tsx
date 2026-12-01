'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, Plus, Trash2 } from 'lucide-react';
import { WEBHOOK_EVENT_TYPES, type WebhookEventType } from '@messagebridge/contracts';
import { api } from '@/lib/api';
import { useConsole } from '@/components/providers/ConsoleProviders';
import { formatDateTime } from '@/lib/utils';

export default function WebhooksPage() {
  const queryClient = useQueryClient();
  const { demoMode } = useConsole();
  const [url, setUrl] = useState('');
  const [events, setEvents] = useState<WebhookEventType[]>([
    'message.received',
    'message.sent',
    'connection.updated',
  ]);
  const [signingSecret, setSigningSecret] = useState<string | null>(null);

  const webhooksQuery = useQuery({
    queryKey: ['webhooks'],
    queryFn: api.listWebhooks,
  });

  const deliveriesQuery = useQuery({
    queryKey: ['webhook-deliveries'],
    queryFn: api.listWebhookDeliveries,
    refetchInterval: 5000,
  });

  const createMut = useMutation({
    mutationFn: () => api.createWebhook(url.trim(), events),
    onSuccess: (res) => {
      setUrl('');
      setSigningSecret(res.signingSecret);
      queryClient.invalidateQueries({ queryKey: ['webhooks'] });
    },
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => api.deleteWebhook(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['webhooks'] }),
  });

  const toggleEvent = (ev: WebhookEventType) => {
    setEvents((prev) => (prev.includes(ev) ? prev.filter((e) => e !== ev) : [...prev, ev]));
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6 lg:p-8">
      <div className="border-b border-slate-200 pb-5">
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">Webhooks</h1>
        <p className="mt-1 text-sm text-slate-500">
          Durable outbox deliveries signed with HMAC-SHA256 (<code className="font-mono">X-MBK-Signature</code>).
        </p>
      </div>

      {signingSecret && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm">
          <div className="font-semibold text-emerald-900">
            Webhook signing secret (shown once):
          </div>
          <div className="mt-2 flex items-center gap-2">
            <code className="flex-1 overflow-x-auto rounded bg-white px-3 py-1.5 font-mono text-xs">
              {signingSecret}
            </code>
            <button
              type="button"
              onClick={() => navigator.clipboard.writeText(signingSecret)}
              className="inline-flex items-center gap-1 rounded border border-emerald-300 bg-white px-2.5 py-1.5 text-xs font-medium text-emerald-800"
            >
              <Copy className="h-3.5 w-3.5" />
              Copy
            </button>
          </div>
        </div>
      )}

      {demoMode ? (
        <p className="text-sm text-slate-600">Demo endpoints and deliveries are read-only.</p>
      ) : (
        <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900">Register Webhook Endpoint</h2>
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://your-backend.example.com/webhooks/messagebridge"
            className="w-full max-w-xl rounded-md border border-slate-300 px-3 py-1.5 text-sm"
          />
          <div className="flex flex-wrap gap-2">
            {WEBHOOK_EVENT_TYPES.map((ev) => (
              <label
                key={ev}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs"
              >
                <input
                  type="checkbox"
                  checked={events.includes(ev)}
                  onChange={() => toggleEvent(ev)}
                />
                <span className="font-mono">{ev}</span>
              </label>
            ))}
          </div>
          {createMut.isError && (
            <p className="text-xs text-rose-600">{(createMut.error as Error).message}</p>
          )}
          <button
            type="button"
            disabled={createMut.isPending || !url.trim() || events.length === 0}
            onClick={() => createMut.mutate()}
            className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Webhook
          </button>
        </section>
      )}

      <section className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-4 py-3 text-sm font-semibold text-slate-900">
          Registered Endpoints
        </div>
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium uppercase text-slate-500">
            <tr>
              <th className="px-4 py-2.5">URL</th>
              <th className="px-4 py-2.5">Events</th>
              <th className="px-4 py-2.5">Created</th>
              <th className="px-4 py-2.5 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {(webhooksQuery.data ?? []).map((wh) => (
              <tr key={wh.id}>
                <td className="px-4 py-3 font-mono text-xs text-slate-800">{wh.url}</td>
                <td className="px-4 py-3 text-xs text-slate-600">{wh.events.join(', ')}</td>
                <td className="px-4 py-3 text-xs text-slate-500">{formatDateTime(wh.createdAt)}</td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    disabled={demoMode || deleteMut.isPending}
                    onClick={() => deleteMut.mutate(wh.id)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-rose-700 hover:underline"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                </td>
              </tr>
            ))}
            {(webhooksQuery.data ?? []).length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-xs text-slate-500">
                  No webhooks registered yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>

      <section className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-4 py-3 text-sm font-semibold text-slate-900">
          Outbox Deliveries
        </div>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 font-medium uppercase text-slate-500">
            <tr>
              <th className="px-4 py-2.5">Event</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5">Attempts</th>
              <th className="px-4 py-2.5">HTTP</th>
              <th className="px-4 py-2.5">Updated</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {(deliveriesQuery.data ?? []).map((d) => (
              <tr key={d.id}>
                <td className="px-4 py-2.5 font-mono">{d.eventType}</td>
                <td className="px-4 py-2.5">{d.status}</td>
                <td className="px-4 py-2.5">{d.attempts}</td>
                <td className="px-4 py-2.5">{d.lastHttpStatus ?? '—'}</td>
                <td className="px-4 py-2.5 text-slate-500">{formatDateTime(d.updatedAt)}</td>
              </tr>
            ))}
            {(deliveriesQuery.data ?? []).length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                  No webhook deliveries yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>
    </div>
  );
}
