'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { api } from '@/lib/api';
import { formatDateTime, getDisplayName } from '@/lib/utils';

export default function ContactsPage() {
  const [search, setSearch] = useState('');

  const { data: contacts = [], isLoading } = useQuery({
    queryKey: ['contacts', search],
    queryFn: () => api.listContacts(search || undefined),
  });

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6 lg:p-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Contacts</h1>
          <p className="mt-1 text-sm text-slate-500">
            Tenant-scoped contacts with provider-native identifiers and CRM metadata.
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search contacts..."
            className="w-full rounded-md border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm"
          />
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        {isLoading ? (
          <div className="p-8 text-center text-sm text-slate-400">Loading contacts...</div>
        ) : contacts.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">No contacts recorded yet.</div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Phone / External ID</th>
                <th className="px-4 py-3">Lead Status</th>
                <th className="px-4 py-3">Assigned</th>
                <th className="px-4 py-3">Updated</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {contacts.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-900">{getDisplayName(c)}</td>
                  <td className="px-4 py-3">
                    <div className="text-slate-800">{c.phoneNumber || '—'}</div>
                    <div className="font-mono text-[11px] text-slate-400">{c.externalId}</div>
                  </td>
                  <td className="px-4 py-3 capitalize">{c.leadStatus}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{c.assignedTo || '—'}</td>
                  <td className="px-4 py-3 text-xs text-slate-500">{formatDateTime(c.updatedAt)}</td>
                  <td className="px-4 py-3 text-right">
                    <Link href="/inbox" className="text-xs font-medium text-emerald-700 hover:underline">
                      Inbox
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
