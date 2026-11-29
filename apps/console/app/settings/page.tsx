'use client';

import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Download, ShieldCheck, Trash2 } from 'lucide-react';
import { api, GATEWAY_URL, WS_URL } from '@/lib/api';

export default function SettingsPage() {
  const [retentionDays, setRetentionDays] = useState(90);
  const [retentionResult, setRetentionResult] = useState<string | null>(null);

  const retentionMut = useMutation({
    mutationFn: () => api.applyRetention(retentionDays),
    onSuccess: (res) => setRetentionResult(`Purged ${res.purgedCount} messages older than ${retentionDays} days.`),
  });

  const handleExport = async () => {
    const data = await api.exportTenantData();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `messagebridge-export-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6 lg:p-8">
      <div className="border-b border-slate-200 pb-5">
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">Settings</h1>
        <p className="mt-1 text-sm text-slate-500">
          Data retention, tenant export, and gateway security posture.
        </p>
      </div>

      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <ShieldCheck className="h-4 w-4 text-emerald-700" />
          Gateway Endpoints & Auth Model
        </div>
        <dl className="mt-4 divide-y divide-slate-100 text-sm">
          <div className="flex justify-between py-2.5">
            <dt className="text-slate-500">Gateway URL</dt>
            <dd className="font-mono text-xs text-slate-800">{GATEWAY_URL}</dd>
          </div>
          <div className="flex justify-between py-2.5">
            <dt className="text-slate-500">Socket.IO URL</dt>
            <dd className="font-mono text-xs text-slate-800">{WS_URL}</dd>
          </div>
          <div className="flex justify-between py-2.5">
            <dt className="text-slate-500">Console Auth</dt>
            <dd className="text-xs text-slate-700">Short-lived scoped token (15m TTL)</dd>
          </div>
          <div className="flex justify-between py-2.5">
            <dt className="text-slate-500">Provider Session Storage</dt>
            <dd className="text-xs text-slate-700">AES-256-GCM encrypted on gateway disk</dd>
          </div>
        </dl>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
        <h2 className="text-sm font-semibold text-slate-900">Retention & Data Export</h2>
        <div className="flex flex-wrap items-center gap-3">
          <label className="text-xs text-slate-600">Purge messages older than (days):</label>
          <input
            type="number"
            min={1}
            max={3650}
            value={retentionDays}
            onChange={(e) => setRetentionDays(Number(e.target.value))}
            className="w-24 rounded-md border border-slate-300 px-2.5 py-1 text-sm"
          />
          <button
            type="button"
            disabled={retentionMut.isPending}
            onClick={() => retentionMut.mutate()}
            className="inline-flex items-center gap-1.5 rounded-md border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Apply Retention
          </button>
          <button
            type="button"
            onClick={handleExport}
            className="ml-auto inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            Export Tenant JSON
          </button>
        </div>
        {retentionResult && <p className="text-xs text-emerald-700">{retentionResult}</p>}
      </section>
    </div>
  );
}
