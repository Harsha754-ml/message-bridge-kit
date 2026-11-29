import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { Server as SocketIOServer } from 'socket.io';
import {
  ProviderError,
  SOCKET_EVENTS,
  type ConnectionDTO,
  type ConversationDTO,
  type EventEnvelope,
  type MessageDTO,
  type MessagingProvider,
  type ProviderEvent,
  type ProviderId,
  type WebhookEventType,
} from '@messagebridge/contracts';
import { MetaCloudProvider } from '@messagebridge/provider-meta';
import type { GatewayRepository } from '../database/repositories';
import { RemoteAdapterProvider } from './remoteAdapterProvider';
import type { WebhookOutboxWorker } from './webhookWorker';

const MIME_EXT_MAP: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'audio/ogg': '.ogg',
  'audio/mpeg': '.mp3',
  'audio/mp4': '.m4a',
  'application/pdf': '.pdf',
  'text/plain': '.txt',
};

function safeExt(mimeType: string | null, originalName: string | null): string {
  if (originalName) {
    const ext = path.extname(originalName).replace(/[^a-zA-Z0-9.]/g, '');
    if (ext && ext.length <= 10) return ext;
  }
  if (mimeType) {
    const base = mimeType.split(';')[0].trim().toLowerCase();
    if (MIME_EXT_MAP[base]) return MIME_EXT_MAP[base];
  }
  return '.bin';
}

export class GatewayManager {
  private readonly providers = new Map<string, MessagingProvider>();

  constructor(
    private readonly repo: GatewayRepository,
    private readonly webhookWorker: WebhookOutboxWorker,
    private readonly io: SocketIOServer,
    private readonly cfg: {
      authStorageDir: string;
      mediaStorageDir: string;
      maxMediaSizeBytes: number;
      sessionEncryptionKey: string;
      baileysAdapterUrl: string;
      adapterRpcSecret: string;
      logLevel: string;
    },
  ) {}

  async initializeAll(): Promise<void> {
    const connections = this.repo.listConnections();
    for (const conn of connections) {
      const provider = this.getOrCreateProvider(conn.id, conn.tenantId, conn.providerId);
      await provider.restoreIfSessionExists();
    }
  }

  async shutdownAll(): Promise<void> {
    for (const provider of this.providers.values()) {
      await provider.disconnect().catch(() => undefined);
    }
  }

  listConnections(tenantId: string): ConnectionDTO[] {
    return this.repo.listConnections(tenantId).map((conn) => {
      const provider = this.getOrCreateProvider(conn.id, conn.tenantId, conn.providerId);
      const snap = provider.getSnapshot();
      return {
        id: conn.id,
        tenantId: conn.tenantId,
        providerId: conn.providerId,
        label: conn.label,
        status: snap.status,
        qr: snap.qr,
        qrGeneratedAt: snap.qrGeneratedAt,
        account: snap.account ?? conn.account,
        lastError: snap.lastError ?? conn.lastError,
        lastConnectedAt: snap.lastConnectedAt ?? conn.lastConnectedAt,
        reconnectAttempts: snap.reconnectAttempts,
        connectedSince: snap.connectedSince,
        capabilities: provider.capabilities,
        providerVersion: provider.metadata.version,
        createdAt: conn.createdAt,
        updatedAt: conn.updatedAt,
      };
    });
  }

  getConnectionDTO(tenantId: string, connectionId: string): ConnectionDTO | null {
    return this.listConnections(tenantId).find((c) => c.id === connectionId) ?? null;
  }

  createConnection(tenantId: string, providerId: ProviderId, label: string, actor: string): ConnectionDTO {
    const created = this.repo.createConnection({ tenantId, providerId, label });
    this.getOrCreateProvider(created.id, tenantId, providerId);
    this.repo.addAuditLog({
      tenantId,
      actor,
      action: 'connection.created',
      resourceType: 'connection',
      resourceId: created.id,
      metadata: { providerId },
    });
    return this.getConnectionDTO(tenantId, created.id)!;
  }

  async connect(tenantId: string, connectionId: string, actor: string): Promise<ConnectionDTO> {
    const provider = this.requireProvider(tenantId, connectionId);
    await provider.connect();
    this.repo.addAuditLog({
      tenantId,
      actor,
      action: 'connection.connect_requested',
      resourceType: 'connection',
      resourceId: connectionId,
    });
    return this.getConnectionDTO(tenantId, connectionId)!;
  }

  async disconnect(tenantId: string, connectionId: string, actor: string): Promise<ConnectionDTO> {
    const provider = this.requireProvider(tenantId, connectionId);
    await provider.disconnect();
    this.repo.addAuditLog({
      tenantId,
      actor,
      action: 'connection.disconnected',
      resourceType: 'connection',
      resourceId: connectionId,
    });
    return this.getConnectionDTO(tenantId, connectionId)!;
  }

  async logout(tenantId: string, connectionId: string, actor: string): Promise<ConnectionDTO> {
    const provider = this.requireProvider(tenantId, connectionId);
    await provider.logout();
    this.repo.addAuditLog({
      tenantId,
      actor,
      action: 'connection.logged_out',
      resourceType: 'connection',
      resourceId: connectionId,
    });
    return this.getConnectionDTO(tenantId, connectionId)!;
  }

  async restart(tenantId: string, connectionId: string, actor: string): Promise<ConnectionDTO> {
    const provider = this.requireProvider(tenantId, connectionId);
    await provider.restart();
    this.repo.addAuditLog({
      tenantId,
      actor,
      action: 'connection.restarted',
      resourceType: 'connection',
      resourceId: connectionId,
    });
    return this.getConnectionDTO(tenantId, connectionId)!;
  }

  async sendText(params: {
    tenantId: string;
    conversationId: string;
    text: string;
    actor: string;
  }): Promise<{ message: MessageDTO; conversation: ConversationDTO }> {
    const conv = this.repo.getConversationById(params.tenantId, params.conversationId);
    if (!conv) {
      throw new ProviderError('INVALID_RECIPIENT', 'Conversation not found', 404);
    }

    const provider = this.requireProvider(params.tenantId, conv.connectionId);
    const { providerMessageId, timestamp } = await provider.sendText(conv.externalId, params.text);
    const snap = provider.getSnapshot();

    const { message, conversation } = this.repo.insertMessageIfAbsent({
      tenantId: params.tenantId,
      connectionId: conv.connectionId,
      conversationId: conv.id,
      providerMessageId,
      senderExternalId: snap.account?.providerUserId || 'me',
      messageType: 'text',
      content: params.text,
      direction: 'outbound',
      timestampMs: timestamp,
      deliveryStatus: 'sent',
      incrementUnread: false,
    });

    this.repo.addAuditLog({
      tenantId: params.tenantId,
      actor: params.actor,
      action: 'message.sent',
      resourceType: 'message',
      resourceId: message.id,
      metadata: { connectionId: conv.connectionId, messageType: 'text' },
    });

    this.emitRealtimeAndWebhook(params.tenantId, conv.connectionId, 'message.sent', {
      message,
      conversation,
    });
    this.io.to(params.tenantId).emit(SOCKET_EVENTS.MESSAGE_SENT, { message, conversation });
    this.io.to(params.tenantId).emit(SOCKET_EVENTS.CONVERSATION_UPDATED, conversation);

    return { message, conversation };
  }

  async startConversation(params: {
    tenantId: string;
    connectionId: string;
    phoneNumber: string;
    text: string;
    actor: string;
  }): Promise<{ message: MessageDTO; conversation: ConversationDTO }> {
    const provider = this.requireProvider(params.tenantId, params.connectionId);
    const resolved = await provider.resolveRecipient(params.phoneNumber);
    const contact = this.repo.upsertContact({
      tenantId: params.tenantId,
      connectionId: params.connectionId,
      externalId: resolved.externalId,
      phoneNumber: resolved.phoneNumber,
    });
    const conv = this.repo.getOrCreateConversation(
      params.tenantId,
      params.connectionId,
      contact,
      resolved.externalId,
    );
    return this.sendText({
      tenantId: params.tenantId,
      conversationId: conv.id,
      text: params.text,
      actor: params.actor,
    });
  }

  async sendMedia(params: {
    tenantId: string;
    conversationId: string;
    buffer: Buffer;
    mimeType: string;
    fileName: string;
    caption?: string;
    actor: string;
  }): Promise<{ message: MessageDTO; conversation: ConversationDTO }> {
    const conv = this.repo.getConversationById(params.tenantId, params.conversationId);
    if (!conv) {
      throw new ProviderError('INVALID_RECIPIENT', 'Conversation not found', 404);
    }

    const provider = this.requireProvider(params.tenantId, conv.connectionId);
    const { providerMessageId, timestamp, messageType } = await provider.sendMedia({
      targetExternalId: conv.externalId,
      buffer: params.buffer,
      mimeType: params.mimeType,
      fileName: params.fileName,
      caption: params.caption,
    });

    const storedFilename = await this.persistMediaFile(params.buffer, params.mimeType, params.fileName);
    const mediaId = this.repo.createMediaItem({
      tenantId: params.tenantId,
      connectionId: conv.connectionId,
      storedFilename,
      mimeType: params.mimeType,
      originalName: params.fileName,
      sizeBytes: params.buffer.length,
    });

    const snap = provider.getSnapshot();
    const { message, conversation } = this.repo.insertMessageIfAbsent({
      tenantId: params.tenantId,
      connectionId: conv.connectionId,
      conversationId: conv.id,
      providerMessageId,
      senderExternalId: snap.account?.providerUserId || 'me',
      messageType,
      content: params.caption?.trim() || null,
      mediaId,
      mediaMimeType: params.mimeType,
      mediaFileName: params.fileName,
      mediaSize: params.buffer.length,
      direction: 'outbound',
      timestampMs: timestamp,
      deliveryStatus: 'sent',
      incrementUnread: false,
    });

    this.repo.addAuditLog({
      tenantId: params.tenantId,
      actor: params.actor,
      action: 'message.sent_media',
      resourceType: 'message',
      resourceId: message.id,
      metadata: { connectionId: conv.connectionId, messageType },
    });

    this.emitRealtimeAndWebhook(params.tenantId, conv.connectionId, 'message.sent', {
      message,
      conversation,
    });
    this.io.to(params.tenantId).emit(SOCKET_EVENTS.MESSAGE_SENT, { message, conversation });
    this.io.to(params.tenantId).emit(SOCKET_EVENTS.CONVERSATION_UPDATED, conversation);

    return { message, conversation };
  }

  private requireProvider(tenantId: string, connectionId: string): MessagingProvider {
    const conn = this.repo.getConnection(tenantId, connectionId);
    if (!conn) {
      throw new ProviderError('INVALID_RECIPIENT', 'Connection not found for tenant', 404);
    }
    return this.getOrCreateProvider(conn.id, conn.tenantId, conn.providerId);
  }

  private getOrCreateProvider(
    connectionId: string,
    tenantId: string,
    providerId: ProviderId,
  ): MessagingProvider {
    const existing = this.providers.get(connectionId);
    if (existing) return existing;

    const provider: MessagingProvider =
      providerId === 'meta-cloud'
        ? new MetaCloudProvider()
        : new RemoteAdapterProvider({
            baseUrl: this.cfg.baileysAdapterUrl,
            rpcSecret: this.cfg.adapterRpcSecret,
            tenantId,
            connectionId,
          });

    provider.setEventHandler((event) => this.handleProviderEvent(tenantId, connectionId, event));
    this.providers.set(connectionId, provider);
    return provider;
  }

  async handleRemoteProviderEvent(
    tenantId: string,
    connectionId: string,
    event: ProviderEvent,
  ): Promise<void> {
    const provider = this.providers.get(connectionId);
    if (event.kind === 'state' && provider instanceof RemoteAdapterProvider) {
      provider.updateCachedSnapshot(event.snapshot);
    }
    await this.handleProviderEvent(tenantId, connectionId, event);
  }

  private async handleProviderEvent(
    tenantId: string,
    connectionId: string,
    event: ProviderEvent,
  ): Promise<void> {
    switch (event.kind) {
      case 'state': {
        this.repo.updateConnectionState(connectionId, {
          status: event.snapshot.status,
          account: event.snapshot.account,
          lastError: event.snapshot.lastError,
          lastConnectedAt: event.snapshot.lastConnectedAt,
        });
        const dto = this.getConnectionDTO(tenantId, connectionId);
        if (dto) {
          this.io.to(tenantId).emit(SOCKET_EVENTS.CONNECTION_UPDATED, dto);
          this.emitRealtimeAndWebhook(tenantId, connectionId, 'connection.updated', {
            status: dto.status,
            account: dto.account,
          });
        }
        break;
      }

      case 'qr': {
        this.io.to(tenantId).emit(SOCKET_EVENTS.CONNECTION_QR, {
          connectionId,
          qr: event.qr,
          generatedAt: event.generatedAt,
        });
        this.emitRealtimeAndWebhook(tenantId, connectionId, 'connection.qr', {
          generatedAt: event.generatedAt,
        });
        break;
      }

      case 'identity_linked': {
        this.repo.linkIdentity(
          tenantId,
          connectionId,
          event.primaryExternalId,
          event.alternateExternalId,
          event.phoneNumber,
        );
        break;
      }

      case 'contact': {
        const contact = this.repo.upsertContact({
          tenantId,
          connectionId,
          externalId: event.contact.externalId,
          alternateExternalId: event.contact.alternateExternalId,
          phoneNumber: event.contact.phoneNumber,
          displayName: event.contact.displayName,
        });
        this.io.to(tenantId).emit(SOCKET_EVENTS.CONTACT_UPDATED, contact);
        break;
      }

      case 'message': {
        const m = event.message;
        const contact = this.repo.upsertContact({
          tenantId,
          connectionId,
          externalId: m.conversationExternalId,
          alternateExternalId: m.alternateExternalId,
          phoneNumber: m.phoneNumber,
          displayName: m.displayName,
        });
        const conv = this.repo.getOrCreateConversation(
          tenantId,
          connectionId,
          contact,
          m.conversationExternalId,
        );

        let mediaId: string | null = null;
        if (m.mediaBuffer && m.mediaBuffer.length > 0) {
          const storedFilename = await this.persistMediaFile(
            m.mediaBuffer,
            m.mediaMimeType,
            m.mediaFileName,
          );
          mediaId = this.repo.createMediaItem({
            tenantId,
            connectionId,
            storedFilename,
            mimeType: m.mediaMimeType || 'application/octet-stream',
            originalName: m.mediaFileName,
            sizeBytes: m.mediaBuffer.length,
          });
        }

        const { message, inserted, conversation } = this.repo.insertMessageIfAbsent({
          tenantId,
          connectionId,
          conversationId: conv.id,
          providerMessageId: m.providerMessageId,
          senderExternalId: m.senderExternalId,
          messageType: m.messageType,
          content: m.content,
          mediaId,
          mediaMimeType: m.mediaMimeType,
          mediaFileName: m.mediaFileName,
          mediaSize: m.mediaSize,
          direction: m.direction,
          timestampMs: m.timestamp,
          deliveryStatus: m.direction === 'outbound' ? 'sent' : 'delivered',
          incrementUnread: m.isRealtimeNotify && m.direction === 'inbound',
        });

        if (!inserted) break;

        if (m.direction === 'inbound') {
          this.io.to(tenantId).emit(SOCKET_EVENTS.MESSAGE_RECEIVED, { message, conversation });
          this.emitRealtimeAndWebhook(tenantId, connectionId, 'message.received', {
            message,
            conversation,
          });
        } else {
          this.io.to(tenantId).emit(SOCKET_EVENTS.MESSAGE_SENT, { message, conversation });
        }
        this.io.to(tenantId).emit(SOCKET_EVENTS.CONVERSATION_UPDATED, conversation);
        break;
      }

      case 'status': {
        const updated = this.repo.updateMessageStatus(
          tenantId,
          connectionId,
          event.update.providerMessageId,
          event.update.deliveryStatus,
        );
        if (updated) {
          this.io.to(tenantId).emit(SOCKET_EVENTS.MESSAGE_STATUS, updated);
          this.emitRealtimeAndWebhook(tenantId, connectionId, 'message.status', {
            messageId: updated.id,
            providerMessageId: updated.providerMessageId,
            deliveryStatus: updated.deliveryStatus,
          });
        }
        break;
      }

      case 'log': {
        this.repo.addAuditLog({
          tenantId,
          actor: 'provider',
          action: `${event.category}.${event.level}`,
          resourceType: 'connection',
          resourceId: connectionId,
          metadata: { message: event.message },
        });
        break;
      }
    }
  }

  private async persistMediaFile(
    buffer: Buffer,
    mimeType: string | null,
    originalName: string | null,
  ): Promise<string> {
    await fs.mkdir(this.cfg.mediaStorageDir, { recursive: true });
    const ext = safeExt(mimeType, originalName);
    const filename = `${crypto.randomUUID()}${ext}`;
    await fs.writeFile(path.join(this.cfg.mediaStorageDir, filename), buffer);
    return filename;
  }

  private emitRealtimeAndWebhook(
    tenantId: string,
    connectionId: string,
    type: WebhookEventType,
    data: Record<string, unknown>,
  ): void {
    const envelope: EventEnvelope = {
      id: `evt_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`,
      type,
      schemaVersion: '1',
      createdAt: new Date().toISOString(),
      tenantId,
      connectionId,
      data,
    };
    this.webhookWorker.enqueueEvent(envelope);
  }
}
