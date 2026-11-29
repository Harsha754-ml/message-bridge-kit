import {
  ProviderError,
  type MessagingProvider,
  type ProviderCapabilities,
  type ProviderEvent,
  type ProviderMetadata,
  type ProviderStateSnapshot,
} from '@messagebridge/contracts';

/**
 * Planned Meta WhatsApp Cloud API adapter.
 * Intentionally returns FEATURE_NOT_SUPPORTED / not-configured errors rather than faking parity.
 */
export class MetaCloudProvider implements MessagingProvider {
  readonly metadata: ProviderMetadata = {
    id: 'meta-cloud',
    displayName: 'WhatsApp Cloud API (Meta)',
    version: 'planned',
    stability: 'planned',
    description:
      'Official Meta WhatsApp Business Cloud API adapter (planned — requires Meta Business verification & Cloud API credentials).',
  };

  readonly capabilities: ProviderCapabilities = {
    qrPairing: false,
    sessionPersistence: true,
    textSend: true,
    mediaSend: true,
    supportedMediaTypes: ['text', 'image', 'video', 'audio', 'document'],
    deliveryReceipts: true,
    readReceipts: true,
    recipientLookup: false,
    multiDevice: false,
  };

  private snapshot: ProviderStateSnapshot = {
    status: 'DISCONNECTED',
    qr: null,
    qrGeneratedAt: null,
    account: null,
    lastError: 'Meta Cloud API adapter is planned and not configured',
    lastConnectedAt: null,
    reconnectAttempts: 0,
    connectedSince: null,
  };

  setEventHandler(_handler: (event: ProviderEvent) => void | Promise<void>): void {
    // Planned
  }

  getSnapshot(): ProviderStateSnapshot {
    return { ...this.snapshot };
  }

  async connect(): Promise<ProviderStateSnapshot> {
    throw new ProviderError(
      'FEATURE_NOT_SUPPORTED',
      'Meta Cloud API does not use QR pairing and is currently marked as planned.',
      501,
    );
  }

  async disconnect(): Promise<ProviderStateSnapshot> {
    return this.getSnapshot();
  }

  async logout(): Promise<ProviderStateSnapshot> {
    throw new ProviderError(
      'FEATURE_NOT_SUPPORTED',
      'Meta Cloud API adapter does not support interactive device logout.',
      501,
    );
  }

  async restart(): Promise<ProviderStateSnapshot> {
    throw new ProviderError(
      'FEATURE_NOT_SUPPORTED',
      'Meta Cloud API adapter is planned and not yet implemented.',
      501,
    );
  }

  async restoreIfSessionExists(): Promise<boolean> {
    return false;
  }

  async sendText(): Promise<{ providerMessageId: string; timestamp: number }> {
    throw new ProviderError(
      'FEATURE_NOT_SUPPORTED',
      'Meta Cloud API adapter is planned and not yet configured.',
      501,
    );
  }

  async sendMedia(): Promise<{
    providerMessageId: string;
    timestamp: number;
    messageType: 'image' | 'video' | 'audio' | 'document';
  }> {
    throw new ProviderError(
      'FEATURE_NOT_SUPPORTED',
      'Meta Cloud API adapter is planned and not yet configured.',
      501,
    );
  }

  async resolveRecipient(): Promise<{ externalId: string; phoneNumber: string }> {
    throw new ProviderError(
      'FEATURE_NOT_SUPPORTED',
      'Meta Cloud API does not support interactive onWhatsApp recipient lookup.',
      501,
    );
  }
}
