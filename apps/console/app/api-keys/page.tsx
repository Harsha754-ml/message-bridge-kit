'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, KeyRound, Plus, Trash2 } from 'lucide-react';
import { API_KEY_SCOPES, type ApiKeyScope } from '@messagebridge/contracts';
import { api } from '@/lib/api';
import { formatDateTime } from '@/lib/utils';

export default function ApiKeysPage() {
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [scopes, setScopes] = useState<ApiKeyScope[]>([
    'connections:read',
    'messages:read',
    'messages:write',
  ]);
  const [createdSecret, setCreatedSecret] = useState<string | null>(null);

  const keysQuery = useQuery({
    queryKey: ['api-keys'],
    queryFn: api.listApiKeys,
  });

  const createMut = useMutation({
    mutationFn: () => api.createApiKey(name.trim(), scopes),
    onSuccess: (res) => {
      setName('');
      setCreatedSecret(res.secretKey);
      queryClient.invalidateQueries({ queryKey: ['api-keys'] });
    },
  });

  const revokeMut = useMutation({
    mutationFn: (id: string) => api.revokeApiKey(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['api-keys'] }),
  });

  const toggleScope = (scope: ApiKeyScope) => {
    setScopes((prev) =>
      prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope],
    );
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6 lg:p-8">
      <div className="border-b border-slate-200 pb-5">
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">API Keys</h1>
        <p className="mt-1 text-sm text-slate-500">
          Server-side scoped API keys (SHA-256 hashed at rest, shown once on creation). Never embed
          long-lived API keys in browser code.
        </p>
      </div>

      {createdSecret && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm">
          <div className="font-semibold text-emerald-900">
            Copy your new API key now — it will not be shown again:
          </div>
          <div className="mt-2 flex items-center gap-2">
            <code className="flex-1 overflow-x-auto rounded bg-white px-3 py-1.5 font-mono text-xs text-slate-900">
              {createdSecret}
            </code>
            <button
              type="button"
              onClick={() => navigator.clipboard.writeText(createdSecret)}
              className="inline-flex items-center gap-1 rounded border border-emerald-300 bg-white px-2.5 py-1.5 text-xs font-medium text-emerald-800"
            >
              <Copy className="h-3.5 w-3.5" />
              Copy
            </button>
          </div>
        </div>
      )}

      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="text-sm font-semibold text-slate-900">Create Scoped API Key</h2>
        <div className="mt-3 space-y-4">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Key label (e.g. CRM Backend Sync)"
            className="w-full max-w-md rounded-md border border-slate-300 px-3 py-1.5 text-sm"
          />
          <div className="flex flex-wrap gap-2">
            {API_KEY_SCOPES.map((scope) => (
              <label
                key={scope}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs"
              >
                <input
                  type="checkbox"
                  checked={scopes.includes(scope)}
                  onChange={() => toggleScope(scope)}
                />
                <span className="font-mono">{scope}</span>
              </label>
            ))}
          </div>
          <button
            type="button"
            disabled={createMut.isPending || !name.trim() || scopes.length === 0}
            onClick={() => createMut.mutate()}
            className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            Generate API Key
          </button>
        </div>
      </section>

      <section className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Prefix</th>
              <th className="px-4 py-3">Scopes</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Created</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {(keysQuery.data ?? []).map((k) => (
              <tr key={k.id}>
                <td className="px-4 py-3 font-medium text-slate-900">
                  <span className="inline-flex items-center gap-1.5">
                    <KeyRound className="h-3.5 w-3.5 text-slate-400" />
                    {k.name}
                  </span>
                </td>
                <td className="px-4 py-3 font-mono text-xs text-slate-600">{k.prefix}…</td>
                <td className="px-4 py-3 text-xs text-slate-600">{k.scopes.join(', ')}</td>
                <td className="px-4 py-3 text-xs">
                  {k.revokedAt ? (
                    <span className="rounded bg-rose-50 px-2 py-0.5 text-rose-700">Revoked</span>
                  ) : (
                    <span className="rounded bg-emerald-50 px-2 py-0.5 text-emerald-700">Active</span>
                  )}
                </td>
                <td className="px-4 py-3 text-xs text-slate-500">{formatDateTime(k.createdAt)}</td>
                <td className="px-4 py-3 text-right">
                  {!k.revokedAt && (
                    <button
                      type="button"
                      onClick={() => revokeMut.mutate(k.id)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-rose-700 hover:underline"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Revoke
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {(keysQuery.data ?? []).length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-xs text-slate-500">
                  No tenant API keys created yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>
    </div>
  );
}
