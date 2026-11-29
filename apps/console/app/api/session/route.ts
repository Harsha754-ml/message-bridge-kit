import { NextResponse } from 'next/server';

const GATEWAY_URL = process.env.NEXT_PUBLIC_GATEWAY_URL || 'http://127.0.0.1:4000';
const SERVER_ADMIN_KEY =
  process.env.BOOTSTRAP_ADMIN_KEY || 'mbk_admin_local_dev_key_change_in_prod';

export async function GET() {
  try {
    const res = await fetch(`${GATEWAY_URL}/v1/tokens/scoped`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${SERVER_ADMIN_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        scopes: [
          'connections:read',
          'connections:write',
          'messages:read',
          'messages:write',
          'contacts:read',
          'contacts:write',
          'webhooks:manage',
          'keys:manage',
          'admin',
        ],
        ttlSeconds: 900,
      }),
      cache: 'no-store',
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: 'Gateway unavailable for scoped token minting' },
        { status: 502 },
      );
    }

    const data = await res.json();
    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ error: 'Cannot reach MessageBridge Gateway' }, { status: 502 });
  }
}
