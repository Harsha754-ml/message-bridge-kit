// Next.js App Router server-side route handler example:
// app/api/mbk/token/route.ts — mints a short-lived scoped token for the browser, keeping the API key server-side.
import { NextResponse } from 'next/server';
import { MessageBridgeClient } from '@messagebridge/sdk-js';

export async function POST() {
  const client = new MessageBridgeClient({
    baseUrl: process.env.MBK_GATEWAY_URL || 'http://127.0.0.1:4000',
    apiKey: process.env.MBK_API_KEY || '',
  });

  const scoped = await client.issueScopedToken(
    ['connections:read', 'messages:read', 'messages:write', 'contacts:read'],
    900,
  );
  return NextResponse.json(scoped);
}
