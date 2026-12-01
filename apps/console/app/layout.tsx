import type { Metadata } from 'next';
import './globals.css';
import { ConsoleProviders } from '@/components/providers/ConsoleProviders';
import { AppShell } from '@/components/layout/AppShell';

export const metadata: Metadata = {
  title: 'MessageBridge Kit — Reference Console',
  description: 'Self-hosted provider-neutral messaging gateway and CRM reference console',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <ConsoleProviders>
          <AppShell>{children}</AppShell>
        </ConsoleProviders>
      </body>
    </html>
  );
}
