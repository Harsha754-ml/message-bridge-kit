import type {
  ApiKeyDTO,
  ApiKeyScope,
  ConnectionDTO,
  ContactDTO,
  ConversationDTO,
  DiagnosticsDTO,
  LeadStatus,
  MessageDTO,
  ProviderId,
  WebhookDeliveryDTO,
  WebhookDTO,
  WebhookEventType,
} from '@messagebridge/contracts';

export const GATEWAY_URL =
  process.env.NEXT_PUBLIC_GATEWAY_URL || 'http://127.0.0.1:4000';
export const WS_URL =
  process.env.NEXT_PUBLIC_WS_URL || 'http://127.0.0.1:4000';

let cachedToken: { token: string; expiresAtMs: number; demo: boolean } | null = null;

export function isDemoModeEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  if (params.get('demo') === '1') {
    window.sessionStorage.setItem('mbk_demo_mode', '1');
    return true;
  }
  if (params.get('demo') === '0') {
    window.sessionStorage.removeItem('mbk_demo_mode');
    return false;
  }
  return window.sessionStorage.getItem('mbk_demo_mode') === '1';
}

export function setDemoModeEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  cachedToken = null;
  if (enabled) window.sessionStorage.setItem('mbk_demo_mode', '1');
  else window.sessionStorage.removeItem('mbk_demo_mode');
}

export async function getScopedToken(): Promise<string> {
  const demo = isDemoModeEnabled();
  if (cachedToken && cachedToken.demo === demo && Date.now() < cachedToken.expiresAtMs - 30_000) {
    return cachedToken.token;
  }
  const endpoint = demo ? '/api/demo-session' : '/api/session';
  const res = await fetch(endpoint, { cache: 'no-store' });
  if (!res.ok) {
    throw new Error('Gateway unavailable (could not obtain scoped session token)');
  }
  const data = (await res.json()) as { token: string; expiresAt: string };
  cachedToken = {
    token: data.token,
    expiresAtMs: new Date(data.expiresAt).getTime(),
    demo,
  };
  return data.token;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = await getScopedToken();
  const hasJsonBody = init?.body !== undefined && !(init.body instanceof FormData);

  const res = await fetch(`${GATEWAY_URL}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(hasJsonBody ? { 'Content-Type': 'application/json' } : {}),
      ...(init?.headers || {}),
    },
  });

  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const errData = (await res.json()) as { error?: { message?: string } | string };
      if (typeof errData.error === 'string') msg = errData.error;
      else if (errData.error?.message) msg = errData.error.message;
    } catch {
      // ignore
    }
    throw new Error(msg);
  }

  return res.json() as Promise<T>;
}

export async function fetchAuthorizedMediaBlobUrl(mediaId: string): Promise<string> {
  const token = await getScopedToken();
  const res = await fetch(`${GATEWAY_URL}/v1/media/${encodeURIComponent(mediaId)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error('Failed to load media');
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}

export const api = {
  listConnections: () =>
    request<{ data: ConnectionDTO[] }>('/v1/connections').then((r) => r.data),
  createConnection: (providerId: ProviderId, label: string) =>
    request<ConnectionDTO>('/v1/connections', {
      method: 'POST',
      body: JSON.stringify({ providerId, label }),
    }),
  getConnection: (id: string) => request<ConnectionDTO>(`/v1/connections/${id}`),
  connectConnection: (id: string) =>
    request<ConnectionDTO>(`/v1/connections/${id}/connect`, { method: 'POST' }),
  disconnectConnection: (id: string) =>
    request<ConnectionDTO>(`/v1/connections/${id}/disconnect`, { method: 'POST' }),
  logoutConnection: (id: string) =>
    request<ConnectionDTO>(`/v1/connections/${id}/logout`, { method: 'POST' }),
  restartConnection: (id: string) =>
    request<ConnectionDTO>(`/v1/connections/${id}/restart`, { method: 'POST' }),

  listConversations: (params?: { search?: string; unreadOnly?: boolean }) => {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.unreadOnly) qs.set('unreadOnly', 'true');
    const q = qs.toString();
    return request<{ data: ConversationDTO[] }>(`/v1/conversations${q ? `?${q}` : ''}`).then(
      (r) => r.data,
    );
  },
  getConversation: (id: string) =>
    request<{ conversation: ConversationDTO; messages: MessageDTO[] }>(`/v1/conversations/${id}`),
  markConversationRead: (id: string) =>
    request<ConversationDTO>(`/v1/conversations/${id}/read`, { method: 'POST' }),

  sendText: (conversationId: string, text: string) =>
    request<{ message: MessageDTO; conversation: ConversationDTO }>('/v1/messages/send', {
      method: 'POST',
      body: JSON.stringify({ conversationId, text }),
    }),
  startConversation: (connectionId: string, phoneNumber: string, text: string) =>
    request<{ message: MessageDTO; conversation: ConversationDTO }>('/v1/messages/start', {
      method: 'POST',
      body: JSON.stringify({ connectionId, phoneNumber, text }),
    }),
  sendMedia: (conversationId: string, file: File, caption?: string) => {
    const form = new FormData();
    form.append('conversationId', conversationId);
    if (caption) form.append('caption', caption);
    form.append('file', file);
    return request<{ message: MessageDTO; conversation: ConversationDTO }>(
      '/v1/messages/send-media',
      { method: 'POST', body: form },
    );
  },

  listContacts: (search?: string) => {
    const qs = search ? `?search=${encodeURIComponent(search)}` : '';
    return request<{ data: ContactDTO[] }>(`/v1/contacts${qs}`).then((r) => r.data);
  },
  updateContact: (
    id: string,
    payload: {
      customName?: string | null;
      email?: string | null;
      notes?: string | null;
      labels?: string[];
      leadStatus?: LeadStatus;
      assignedTo?: string | null;
    },
  ) =>
    request<ContactDTO>(`/v1/contacts/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  listWebhooks: () => request<{ data: WebhookDTO[] }>('/v1/webhooks').then((r) => r.data),
  createWebhook: (url: string, events: WebhookEventType[]) =>
    request<{ webhook: WebhookDTO; signingSecret: string }>('/v1/webhooks', {
      method: 'POST',
      body: JSON.stringify({ url, events }),
    }),
  deleteWebhook: (id: string) =>
    request<{ deleted: boolean }>(`/v1/webhooks/${id}`, { method: 'DELETE' }),
  listWebhookDeliveries: () =>
    request<{ data: WebhookDeliveryDTO[] }>('/v1/webhooks/deliveries').then((r) => r.data),

  listApiKeys: () => request<{ data: ApiKeyDTO[] }>('/v1/api-keys').then((r) => r.data),
  createApiKey: (name: string, scopes: ApiKeyScope[]) =>
    request<{ apiKey: ApiKeyDTO; secretKey: string }>('/v1/api-keys', {
      method: 'POST',
      body: JSON.stringify({ name, scopes }),
    }),
  revokeApiKey: (id: string) =>
    request<ApiKeyDTO>(`/v1/api-keys/${id}/revoke`, { method: 'POST' }),

  getDiagnostics: () => request<DiagnosticsDTO>('/v1/diagnostics'),
  applyRetention: (olderThanDays: number) =>
    request<{ purgedCount: number }>('/v1/tenants/retention', {
      method: 'POST',
      body: JSON.stringify({ olderThanDays }),
    }),
  exportTenantData: () => request<Record<string, unknown>>('/v1/tenants/export'),
  resetDemoData: () => request<{ reset: boolean }>('/v1/demo/reset', { method: 'POST' }),
};
