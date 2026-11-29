'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useMutation } from '@tanstack/react-query';
import { QRCodeSVG } from 'qrcode.react';
import {
  Activity,
  AlertCircle,
  LogOut,
  Plus,
  Power,
  RefreshCw,
} from 'lucide-react';
import type { ConnectionDTO, ProviderId } from '@messagebridge/contracts';
import { api } from '@/lib/api';
import { formatDateTime } from '@/lib/utils';
import { useConsole } from '@/components/providers/ConsoleProviders';
import { ConnectionBadge } from '@/components/ui/ConnectionBadge';

export default function ConnectionsPage() {
  const { connections, refreshConnections } = useConsole();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [newLabel, setNewLabel] = useState('');
  const [newProvider, setNewProvider] = useState<ProviderId>('baileys');
  const [confirmLogout, setConfirmLogout] = useState<ConnectionDTO | null>(null);

  const createMut = useMutation({
    mutationFn: () => api.createConnection(newProvider, newLabel.trim() || 'New Connection'),
    onSuccess: () => {
      setNewLabel('');
      setErrorMsg(null);
      refreshConnections();
    },
    onError: (e: Error) => setErrorMsg(e.message),
  });

  const actionMut = useMutation({
    mutationFn: async ({
      id,
      action,
    }: {
      id: string;
      action: 'connect' | 'disconnect' | 'logout' | 'restart';
    }) => {
      if (action === 'connect') return api.connectConnection(id);
      if (action === 'disconnect') return api.disconnectConnection(id);
      if (action === 'logout') return api.logoutConnection(id);
      return api.restartConnection(id);
    },
    onSuccess: () => {
      setErrorMsg(null);
      setConfirmLogout(null);
      refreshConnections();
    },
    onError: (e: Error) => {
      setErrorMsg(e.message);
      setConfirmLogout(null);
    },
  });

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6 lg:p-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Connections</h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage messaging provider adapters, QR pairing, and encrypted session persistence.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMut.mutate();
          }}
          className="flex flex-wrap items-center gap-2"
        >
          <select
            aria-label="Provider"
            value={newProvider}
            onChange={(e) => setNewProvider(e.target.value as ProviderId)}
            className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
          >
            <option value="baileys">WhatsApp Web (Baileys)</option>
            <option value="meta-cloud">Meta Cloud API (Planned)</option>
          </select>
          <input
            type="text"
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            placeholder="Connection label"
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm"
          />
          <button
            type="submit"
            disabled={createMut.isPending}
            className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            Add
          </button>
        </form>
      </div>

      {errorMsg && (
        <div className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="space-y-4">
        {connections.map((conn) => {
          const canConnect =
            conn.status === 'DISCONNECTED' ||
            conn.status === 'LOGGED_OUT' ||
            conn.status === 'ERROR';

          return (
            <div
              key={conn.id}
              className="rounded-lg border border-slate-200 bg-white p-5 space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="text-base font-semibold text-slate-900">{conn.label}</h2>
                    <ConnectionBadge status={conn.status} />
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-600">
                      {conn.providerId}@{conn.providerVersion}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-xs text-slate-500">
                    ID: {conn.id}
                    {conn.account?.phoneNumber ? ` · ${conn.account.phoneNumber}` : ''}
                    {conn.account?.displayName ? ` (${conn.account.displayName})` : ''}
                  </p>
                  {conn.lastError && (
                    <p className="mt-1.5 text-xs text-rose-700">{conn.lastError}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {canConnect ? (
                    <button
                      type="button"
                      disabled={actionMut.isPending}
                      onClick={() => actionMut.mutate({ id: conn.id, action: 'connect' })}
                      className="rounded-md bg-emerald-700 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
                    >
                      Connect
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={actionMut.isPending}
                        onClick={() => actionMut.mutate({ id: conn.id, action: 'restart' })}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Restart
                      </button>
                      <button
                        type="button"
                        disabled={actionMut.isPending}
                        onClick={() => actionMut.mutate({ id: conn.id, action: 'disconnect' })}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Power className="h-3.5 w-3.5" />
                        Disconnect
                      </button>
                      <button
                        type="button"
                        disabled={actionMut.isPending}
                        onClick={() => setConfirmLogout(conn)}
                        className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        Logout
                      </button>
                    </>
                  )}
                  <Link
                    href={`/connections/${conn.id}`}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Activity className="h-3.5 w-3.5" />
                    Diagnostics
                  </Link>
                </div>
              </div>

              {conn.status === 'QR_REQUIRED' && conn.qr && (
                <div className="flex flex-col items-center gap-3 rounded-md border border-slate-200 bg-slate-50 p-5 text-center sm:flex-row sm:text-left">
                  <div className="rounded-md border border-slate-200 bg-white p-3">
                    <QRCodeSVG value={conn.qr} size={180} level="M" />
                  </div>
                  <div className="space-y-1.5 text-xs text-slate-600">
                    <p className="text-sm font-semibold text-slate-900">
                      Scan QR Code with WhatsApp
                    </p>
                    <p>Open WhatsApp → Settings → Linked Devices → Link a Device.</p>
                    <p className="text-slate-400">
                      Generated at {formatDateTime(conn.qrGeneratedAt)}
                    </p>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Confirmation Modal for Destructive Logout */}
      {confirmLogout && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-5 shadow-lg">
            <h3 className="text-sm font-semibold text-slate-900">
              Logout & Clear Encrypted Session?
            </h3>
            <p className="mt-2 text-xs text-slate-600">
              This will unlink <strong>{confirmLogout.label}</strong> from WhatsApp and delete the
              encrypted session keys from disk. You will need to scan a new QR code to reconnect.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmLogout(null)}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={actionMut.isPending}
                onClick={() => actionMut.mutate({ id: confirmLogout.id, action: 'logout' })}
                className="rounded-md bg-rose-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-rose-700"
              >
                Confirm Logout
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
