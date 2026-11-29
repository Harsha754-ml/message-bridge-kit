import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { ConsoleProviders } from '@/components/providers/ConsoleProviders';
import { AppShell } from '@/components/layout/AppShell';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });

export const metadata: Metadata = {
  title: 'MessageBridge Kit — Reference Console',
  description: 'Self-hosted provider-neutral messaging gateway and CRM reference console',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body>
        <ConsoleProviders>
          <AppShell>{children}</AppShell>
        </ConsoleProviders>
      </body>
    </html>
  );
}
