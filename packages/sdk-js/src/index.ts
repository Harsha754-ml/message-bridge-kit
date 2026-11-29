import crypto from 'node:crypto';
import type {
  ApiKeyScope,
  ConnectionDTO,
  ContactDTO,
  ConversationDTO,
  DiagnosticsDTO,
  MessageDTO,
  WebhookDTO,
  WebhookEventType,
} from '@messagebridge/contracts';

export interface MessageBridgeClientOptions {
  baseUrl: string;
  apiKey: string;
}

export class MessageBridgeClient {
  private readonly baseUrl: string;

  constructor(private readonly opts: MessageBridgeClientOptions) {
    this.baseUrl = opts.baseUrl.replace(/\/+$/, '');
  }

  private async request<T>(path: string, init?: RequestInit): Promise<T> {
    const hasJsonBody = init?.body !== undefined && !(init.body instanceof FormData);
    const res = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${this.opts.apiKey}`,
        ...(hasJsonBody ? { 'Content-Type': 'application/json' } : {}),
        ...(init?.headers || {}),
      },
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`MessageBridge API error (${res.status}): ${text}`);
    }
    return res.json() as Promise<T>;
  }

  listConnections() {
    return this.request<{ data: ConnectionDTO[] }>('/v1/connections').then((r) => r.data);
  }

  connect(connectionId: string) {
    return this.request<ConnectionDTO>(`/v1/connections/${connectionId}/connect`, {
      method: 'POST',
    });
  }

  listConversations(params?: { search?: string; unreadOnly?: boolean }) {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.unreadOnly) qs.set('unreadOnly', 'true');
    const q = qs.toString();
    return this.request<{ data: ConversationDTO[] }>(`/v1/conversations${q ? `?${q}` : ''}`).then(
      (r) => r.data,
    );
  }

  getConversation(conversationId: string) {
    return this.request<{ conversation: ConversationDTO; messages: MessageDTO[] }>(
      `/v1/conversations/${conversationId}`,
    );
  }

  sendText(conversationId: string, text: string, idempotencyKey?: string) {
    return this.request<{ message: MessageDTO; conversation: ConversationDTO }>(
      '/v1/messages/send',
      {
        method: 'POST',
        headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
        body: JSON.stringify({ conversationId, text }),
      },
    );
  }

  listContacts(search?: string) {
    const qs = search ? `?search=${encodeURIComponent(search)}` : '';
    return this.request<{ data: ContactDTO[] }>(`/v1/contacts${qs}`).then((r) => r.data);
  }

  createWebhook(url: string, events: WebhookEventType[]) {
    return this.request<{ webhook: WebhookDTO; signingSecret: string }>('/v1/webhooks', {
      method: 'POST',
      body: JSON.stringify({ url, events }),
    });
  }

  issueScopedToken(scopes: ApiKeyScope[], ttlSeconds = 900) {
    return this.request<{ token: string; expiresAt: string; scopes: ApiKeyScope[] }>(
      '/v1/tokens/scoped',
      {
        method: 'POST',
        body: JSON.stringify({ scopes, ttlSeconds }),
      },
    );
  }

  getDiagnostics() {
    return this.request<DiagnosticsDTO>('/v1/diagnostics');
  }
}

export function verifyWebhookSignature(params: {
  rawBody: string | Buffer;
  signatureHeader: string;
  secret: string;
  toleranceSeconds?: number;
  nowSeconds?: number;
}): boolean {
  const tolerance = params.toleranceSeconds ?? 300;
  const now = params.nowSeconds ?? Math.floor(Date.now() / 1000);
  const parts = Object.fromEntries(
    params.signatureHeader.split(',').map((kv) => {
      const idx = kv.indexOf('=');
      return idx > 0 ? [kv.slice(0, idx).trim(), kv.slice(idx + 1).trim()] : ['', ''];
    }),
  );
  const ts = Number(parts.t);
  const v1 = parts.v1;
  if (!Number.isFinite(ts) || !v1 || Math.abs(now - ts) > tolerance) return false;

  const bodyStr = Buffer.isBuffer(params.rawBody) ? params.rawBody.toString('utf8') : params.rawBody;
  const expectedMac = crypto
    .createHmac('sha256', params.secret)
    .update(`${ts}.${bodyStr}`)
    .digest('hex');

  const a = Buffer.from(v1, 'hex');
  const b = Buffer.from(expectedMac, 'hex');
  return a.length > 0 && a.length === b.length && crypto.timingSafeEqual(a, b);
}
