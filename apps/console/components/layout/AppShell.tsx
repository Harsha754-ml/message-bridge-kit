'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  KeyRound,
  LayoutDashboard,
  Menu,
  MessageSquare,
  Plug,
  Settings,
  Users,
  Webhook,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useConsole } from '@/components/providers/ConsoleProviders';
import { ConnectionBadge } from '@/components/ui/ConnectionBadge';

const NAV_ITEMS = [
  { href: '/', label: 'Overview', icon: LayoutDashboard },
  { href: '/inbox', label: 'Inbox', icon: MessageSquare },
  { href: '/contacts', label: 'Contacts', icon: Users },
  { href: '/connections', label: 'Connections', icon: Plug },
  { href: '/api-keys', label: 'API Keys', icon: KeyRound },
  { href: '/webhooks', label: 'Webhooks', icon: Webhook },
  { href: '/settings', label: 'Settings', icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { connections, gatewayReachable } = useConsole();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const primary = connections[0];

  const navContent = (
    <div className="flex h-full flex-col bg-white">
      <div className="flex h-14 items-center justify-between border-b border-slate-200 px-5">
        <Link href="/" className="flex items-center gap-2.5" onClick={() => setMobileNavOpen(false)}>
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-emerald-700 text-xs font-bold text-white">
            MB
          </div>
          <div className="leading-tight">
            <div className="text-sm font-semibold tracking-tight text-slate-900">
              MessageBridge
            </div>
            <div className="text-[11px] text-slate-500">Kit Console</div>
          </div>
        </Link>
        <button
          type="button"
          aria-label="Close navigation"
          onClick={() => setMobileNavOpen(false)}
          className="rounded p-1 text-slate-500 hover:bg-slate-100 lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav aria-label="Main navigation" className="flex-1 space-y-1 p-3">
        {NAV_ITEMS.map((item) => {
          const isActive =
            item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileNavOpen(false)}
              className={cn(
                'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600',
                isActive
                  ? 'bg-emerald-50 text-emerald-900'
                  : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900',
              )}
            >
              <Icon
                className={cn(
                  'h-4 w-4 shrink-0',
                  isActive ? 'text-emerald-700' : 'text-slate-400',
                )}
              />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-slate-200 p-4 space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500">Gateway</span>
          {gatewayReachable && primary ? (
            <ConnectionBadge status={primary.status} />
          ) : gatewayReachable ? (
            <span className="text-xs font-medium text-emerald-700">Ready</span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-700">
              Offline
            </span>
          )}
        </div>
        {primary?.account?.phoneNumber && (
          <div className="truncate text-xs text-slate-500">{primary.account.phoneNumber}</div>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-slate-50 text-slate-900 lg:flex-row">
      {/* Mobile Header */}
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 lg:hidden">
        <button
          type="button"
          aria-label="Open navigation"
          onClick={() => setMobileNavOpen(true)}
          className="rounded-md border border-slate-200 p-2 text-slate-700 hover:bg-slate-50"
        >
          <Menu className="h-4 w-4" />
        </button>
        <span className="text-sm font-semibold text-slate-900">MessageBridge Kit</span>
        {primary ? <ConnectionBadge status={primary.status} /> : <span className="w-8" />}
      </header>

      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 lg:block">
        {navContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="relative z-10 w-64 border-r border-slate-200">{navContent}</div>
        </div>
      )}

      <main className="flex-1 overflow-y-auto">{children}</main>
    </div>
  );
}
