import { NextResponse } from 'next/server';

const GATEWAY_URL = process.env.NEXT_PUBLIC_GATEWAY_URL || 'http://127.0.0.1:4000';
const LOCAL_ADMIN_KEY = 'mbk_admin_local_dev_key_change_in_prod';

export async function GET() {
  const production = process.env.NODE_ENV === 'production';
  if (production && process.env.CONSOLE_TRUST_AUTHENTICATED_PROXY !== 'true') {
    return NextResponse.json({ error: 'Live console sessions are disabled' }, { status: 403 });
  }
  const adminKey = process.env.BOOTSTRAP_ADMIN_KEY || (production ? undefined : LOCAL_ADMIN_KEY);
  if (!adminKey || (production && adminKey === LOCAL_ADMIN_KEY)) {
    return NextResponse.json({ error: 'Console sessions are not configured' }, { status: 503 });
  }
  try {
    const res = await fetch(`${GATEWAY_URL}/v1/tokens/scoped`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${adminKey}`,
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
    return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ error: 'Cannot reach MessageBridge Gateway' }, { status: 502 });
  }
}
