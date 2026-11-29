import {
  ProviderError,
  type MessagingProvider,
  type MessageType,
  type ProviderCapabilities,
  type ProviderEvent,
  type ProviderMetadata,
  type ProviderStateSnapshot,
} from '@messagebridge/contracts';

/**
 * HTTP/RPC client implementing MessagingProvider without importing Baileys or GPL dependencies into Core Gateway.
 */
export class RemoteAdapterProvider implements MessagingProvider {
  readonly metadata: ProviderMetadata = {
    id: 'baileys',
    displayName: 'WhatsApp Web (Baileys Sidecar)',
    version: '6.7.24',
    stability: 'experimental',
    description:
      'Out-of-process HTTP/RPC adapter communicating with @messagebridge/provider-baileys sidecar.',
  };

  readonly capabilities: ProviderCapabilities = {
    qrPairing: true,
    sessionPersistence: true,
    textSend: true,
    mediaSend: true,
    supportedMediaTypes: ['text', 'image', 'video', 'audio', 'document'],
    deliveryReceipts: true,
    readReceipts: true,
    recipientLookup: true,
    multiDevice: true,
  };

  private cachedSnapshot: ProviderStateSnapshot = {
    status: 'DISCONNECTED',
    qr: null,
    qrGeneratedAt: null,
    account: null,
    lastError: null,
    lastConnectedAt: null,
    reconnectAttempts: 0,
    connectedSince: null,
  };

  constructor(
    private readonly opts: {
      baseUrl: string;
      rpcSecret: string;
      tenantId: string;
      connectionId: string;
    },
  ) {}

  setEventHandler(_handler: (event: ProviderEvent) => void | Promise<void>): void {
    // Events are pushed from sidecar via POST /internal/v1/adapter-events
  }

  updateCachedSnapshot(snapshot: ProviderStateSnapshot): void {
    this.cachedSnapshot = snapshot;
  }

  getSnapshot(): ProviderStateSnapshot {
    return { ...this.cachedSnapshot };
  }

  async restoreIfSessionExists(): Promise<boolean> {
    try {
      const snap = await this.rpc<ProviderStateSnapshot>(
        `/adapter/v1/connections/${this.opts.connectionId}/snapshot`,
        { method: 'GET' },
      );
      this.cachedSnapshot = snap;
      return snap.status === 'CONNECTED';
    } catch {
      return false;
    }
  }

  async connect(): Promise<ProviderStateSnapshot> {
    const snap = await this.rpc<ProviderStateSnapshot>(
      `/adapter/v1/connections/${this.opts.connectionId}/connect`,
      { method: 'POST' },
    );
    this.cachedSnapshot = snap;
    return snap;
  }

  async disconnect(): Promise<ProviderStateSnapshot> {
    try {
      const snap = await this.rpc<ProviderStateSnapshot>(
        `/adapter/v1/connections/${this.opts.connectionId}/disconnect`,
        { method: 'POST' },
      );
      this.cachedSnapshot = snap;
      return snap;
    } catch {
      return this.cachedSnapshot;
    }
  }

  async logout(): Promise<ProviderStateSnapshot> {
    const snap = await this.rpc<ProviderStateSnapshot>(
      `/adapter/v1/connections/${this.opts.connectionId}/logout`,
      { method: 'POST' },
    );
    this.cachedSnapshot = snap;
    return snap;
  }

  async restart(): Promise<ProviderStateSnapshot> {
    const snap = await this.rpc<ProviderStateSnapshot>(
      `/adapter/v1/connections/${this.opts.connectionId}/restart`,
      { method: 'POST' },
    );
    this.cachedSnapshot = snap;
    return snap;
  }

  async sendText(
    targetExternalId: string,
    text: string,
  ): Promise<{ providerMessageId: string; timestamp: number }> {
    return this.rpc<{ providerMessageId: string; timestamp: number }>(
      `/adapter/v1/connections/${this.opts.connectionId}/send-text`,
      { method: 'POST', body: JSON.stringify({ targetExternalId, text }) },
    );
  }

  async sendMedia(params: {
    targetExternalId: string;
    buffer: Buffer;
    mimeType: string;
    fileName: string;
    caption?: string;
  }): Promise<{ providerMessageId: string; timestamp: number; messageType: MessageType }> {
    return this.rpc<{ providerMessageId: string; timestamp: number; messageType: MessageType }>(
      `/adapter/v1/connections/${this.opts.connectionId}/send-media`,
      {
        method: 'POST',
        body: JSON.stringify({
          targetExternalId: params.targetExternalId,
          bufferBase64: params.buffer.toString('base64'),
          mimeType: params.mimeType,
          fileName: params.fileName,
          caption: params.caption,
        }),
      },
    );
  }

  async resolveRecipient(phoneNumber: string): Promise<{ externalId: string; phoneNumber: string }> {
    return this.rpc<{ externalId: string; phoneNumber: string }>(
      `/adapter/v1/connections/${this.opts.connectionId}/resolve-recipient`,
      { method: 'POST', body: JSON.stringify({ phoneNumber }) },
    );
  }

  private async rpc<T>(path: string, init: RequestInit): Promise<T> {
    const url = `${this.opts.baseUrl.replace(/\/+$/, '')}${path}`;
    let res: Response;
    try {
      res = await fetch(url, {
        ...init,
        headers: {
          'X-Adapter-Secret': this.opts.rpcSecret,
          'X-Tenant-Id': this.opts.tenantId,
          ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        },
      });
    } catch {
      throw new ProviderError(
        'PROVIDER_ERROR',
        `External Baileys HTTP/RPC adapter is unreachable at ${this.opts.baseUrl}. Start the standalone adapter process before connecting.`,
        503,
        true,
      );
    }

    if (!res.ok) {
      let code: ProviderError['code'] = 'PROVIDER_ERROR';
      let message = `Adapter RPC failed (${res.status})`;
      try {
        const err = (await res.json()) as { error?: { code?: ProviderError['code']; message?: string } };
        if (err.error?.code) code = err.error.code;
        if (err.error?.message) message = err.error.message;
      } catch {
        // ignore
      }
      throw new ProviderError(code, message, res.status);
    }

    return res.json() as Promise<T>;
  }
}
