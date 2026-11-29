import fs from 'node:fs/promises';
import path from 'node:path';
import type { Boom } from '@hapi/boom';
import makeWASocket, {
  Browsers,
  DisconnectReason,
  downloadMediaMessage,
  fetchLatestBaileysVersion,
  jidNormalizedUser,
  type AnyMessageContent,
  type WAMessage,
  type WASocket,
} from '@whiskeysockets/baileys';
import pino from 'pino';
import {
  ProviderError,
  type ConnectionStatus,
  type MessagingProvider,
  type MessageType,
  type ProviderCapabilities,
  type ProviderEvent,
  type ProviderMetadata,
  type ProviderStateSnapshot,
} from '@messagebridge/contracts';
import { useEncryptedMultiFileAuthState } from './encryptedAuthState';
import {
  extractPhoneFromJid,
  isDirectOneToOneJid,
  mapBaileysStatusToDelivery,
  mapWAMessageToNormalized,
} from './messageMapper';

export * from './encryptedAuthState';
export * from './messageMapper';

export interface BaileysProviderOptions {
  authDir: string;
  encryptionKey: string;
  maxMediaSizeBytes: number;
  logLevel?: string;
}

export class BaileysProvider implements MessagingProvider {
  readonly metadata: ProviderMetadata = {
    id: 'baileys',
    displayName: 'WhatsApp Web (Baileys)',
    version: '6.7.24',
    stability: 'experimental',
    description:
      'Experimental unofficial WhatsApp Web adapter using @whiskeysockets/baileys@6.7.24 with AES-256-GCM encrypted session state.',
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

  private sock: WASocket | null = null;
  private status: ConnectionStatus = 'DISCONNECTED';
  private qr: string | null = null;
  private qrGeneratedAt: number | null = null;
  private account: ProviderStateSnapshot['account'] = null;
  private lastError: string | null = null;
  private lastConnectedAt: number | null = null;
  private connectedSince: number | null = null;
  private reconnectAttempts = 0;
  private reconnectTimer: NodeJS.Timeout | null = null;
  private explicitDisconnect = false;
  private connectingLock = false;
  private eventHandler?: (event: ProviderEvent) => void | Promise<void>;
  private readonly logger: pino.Logger;

  constructor(private readonly opts: BaileysProviderOptions) {
    this.logger = pino({ level: opts.logLevel === 'debug' ? 'debug' : 'silent' });
  }

  setEventHandler(handler: (event: ProviderEvent) => void | Promise<void>): void {
    this.eventHandler = handler;
  }

  getSnapshot(): ProviderStateSnapshot {
    return {
      status: this.status,
      qr: this.qr,
      qrGeneratedAt: this.qrGeneratedAt,
      account: this.account,
      lastError: this.lastError,
      lastConnectedAt: this.lastConnectedAt,
      reconnectAttempts: this.reconnectAttempts,
      connectedSince: this.connectedSince,
    };
  }

  async restoreIfSessionExists(): Promise<boolean> {
    const encryptedCreds = path.join(this.opts.authDir, 'creds.json.enc');
    try {
      await fs.access(encryptedCreds);
      await this.emit({
        kind: 'log',
        level: 'info',
        category: 'auth',
        message: 'Encrypted Baileys session found; restoring connection',
      });
      await this.connect();
      return true;
    } catch {
      return false;
    }
  }

  async connect(): Promise<ProviderStateSnapshot> {
    if (
      this.connectingLock ||
      this.status === 'INITIALIZING' ||
      this.status === 'QR_REQUIRED' ||
      this.status === 'CONNECTING' ||
      this.status === 'CONNECTED'
    ) {
      return this.getSnapshot();
    }

    this.connectingLock = true;
    this.explicitDisconnect = false;
    this.clearReconnectTimer();
    this.lastError = null;
    await this.setStatus('INITIALIZING');
    await this.emit({
      kind: 'log',
      level: 'info',
      category: 'gateway',
      message: 'Initializing Baileys WhatsApp socket',
    });

    try {
      const { state, saveCreds } = await useEncryptedMultiFileAuthState(
        this.opts.authDir,
        this.opts.encryptionKey,
      );
      const { version } = await fetchLatestBaileysVersion();

      const sock = makeWASocket({
        version,
        auth: state,
        logger: this.logger,
        browser: Browsers.windows('MessageBridge Kit'),
        printQRInTerminal: false,
        syncFullHistory: false,
        markOnlineOnConnect: false,
      });

      this.sock = sock;
      this.attachListeners(sock, saveCreds);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to initialize Baileys socket';
      this.lastError = msg;
      await this.setStatus('ERROR');
      await this.emit({
        kind: 'log',
        level: 'error',
        category: 'gateway',
        message: `Socket initialization failed: ${msg}`,
      });
    } finally {
      this.connectingLock = false;
    }

    return this.getSnapshot();
  }

  async disconnect(): Promise<ProviderStateSnapshot> {
    this.explicitDisconnect = true;
    this.clearReconnectTimer();
    this.qr = null;
    this.qrGeneratedAt = null;
    this.connectedSince = null;

    const current = this.sock;
    this.sock = null;
    if (current) {
      try {
        current.end(undefined);
      } catch {
        // already closed
      }
    }

    await this.setStatus('DISCONNECTED');
    await this.emit({
      kind: 'log',
      level: 'info',
      category: 'gateway',
      message: 'Connection closed by user',
    });
    return this.getSnapshot();
  }

  async logout(): Promise<ProviderStateSnapshot> {
    this.explicitDisconnect = true;
    this.clearReconnectTimer();
    this.qr = null;
    this.qrGeneratedAt = null;
    this.connectedSince = null;

    const current = this.sock;
    this.sock = null;
    if (current) {
      try {
        await current.logout();
      } catch {
        // ignore if socket already closed
      }
    }

    await fs.rm(this.opts.authDir, { recursive: true, force: true }).catch(() => undefined);
    this.account = null;
    await this.setStatus('LOGGED_OUT');
    await this.emit({
      kind: 'log',
      level: 'info',
      category: 'auth',
      message: 'WhatsApp device logged out and encrypted session cleared',
    });
    return this.getSnapshot();
  }

  async restart(): Promise<ProviderStateSnapshot> {
    await this.disconnect();
    this.reconnectAttempts = 0;
    return this.connect();
  }

  async sendText(
    targetExternalId: string,
    text: string,
  ): Promise<{ providerMessageId: string; timestamp: number }> {
    this.ensureConnected();
    const sent = await this.sock!.sendMessage(targetExternalId, { text });
    if (!sent?.key?.id) {
      throw new ProviderError('PROVIDER_ERROR', 'WhatsApp did not return a message ID', 502, true);
    }
    return { providerMessageId: sent.key.id, timestamp: Date.now() };
  }

  async sendMedia(params: {
    targetExternalId: string;
    buffer: Buffer;
    mimeType: string;
    fileName: string;
    caption?: string;
  }): Promise<{ providerMessageId: string; timestamp: number; messageType: MessageType }> {
    this.ensureConnected();

    if (params.buffer.length > this.opts.maxMediaSizeBytes) {
      throw new ProviderError('UNSUPPORTED_MEDIA', 'Media file exceeds maximum allowed size', 413);
    }

    const mime = params.mimeType.toLowerCase();
    const caption = params.caption?.trim() || undefined;
    let messageType: MessageType = 'document';
    let payload: AnyMessageContent;

    if (mime.startsWith('image/')) {
      messageType = 'image';
      payload = { image: params.buffer, mimetype: params.mimeType, caption };
    } else if (mime.startsWith('video/')) {
      messageType = 'video';
      payload = { video: params.buffer, mimetype: params.mimeType, caption };
    } else if (mime.startsWith('audio/')) {
      messageType = 'audio';
      payload = { audio: params.buffer, mimetype: params.mimeType, ptt: false };
    } else {
      messageType = 'document';
      payload = {
        document: params.buffer,
        mimetype: params.mimeType,
        fileName: params.fileName,
        caption,
      };
    }

    const sent = await this.sock!.sendMessage(params.targetExternalId, payload);
    if (!sent?.key?.id) {
      throw new ProviderError('PROVIDER_ERROR', 'WhatsApp did not confirm media delivery', 502, true);
    }

    return { providerMessageId: sent.key.id, timestamp: Date.now(), messageType };
  }

  async resolveRecipient(phoneNumber: string): Promise<{ externalId: string; phoneNumber: string }> {
    this.ensureConnected();
    const digits = phoneNumber.replace(/\D/g, '');
    if (digits.length < 6 || digits.length > 16) {
      throw new ProviderError('INVALID_RECIPIENT', 'Invalid phone number format', 400);
    }
    const results = await this.sock!.onWhatsApp(digits);
    const match = results?.[0];
    if (!match?.exists || !match.jid) {
      throw new ProviderError('INVALID_RECIPIENT', 'Recipient is not registered on WhatsApp', 404);
    }
    const jid = jidNormalizedUser(match.jid);
    return {
      externalId: jid,
      phoneNumber: extractPhoneFromJid(jid) ?? `+${digits}`,
    };
  }

  private ensureConnected(): void {
    if (!this.sock || this.status !== 'CONNECTED') {
      throw new ProviderError(
        'NOT_CONNECTED',
        'WhatsApp connection is not active. Connect before sending messages.',
        409,
      );
    }
  }

  private attachListeners(sock: WASocket, saveCreds: () => Promise<void>): void {
    sock.ev.on('creds.update', async () => {
      try {
        await saveCreds();
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unknown error';
        await this.emit({
          kind: 'log',
          level: 'error',
          category: 'auth',
          message: `Failed to save encrypted auth state: ${msg}`,
        });
      }
    });

    sock.ev.on('connection.update', async (update) => {
      if (this.sock !== sock) return;
      const { connection, lastDisconnect, qr } = update;

      if (qr) {
        this.qr = qr;
        this.qrGeneratedAt = Date.now();
        await this.setStatus('QR_REQUIRED');
        await this.emit({ kind: 'qr', qr, generatedAt: this.qrGeneratedAt });
        await this.emit({
          kind: 'log',
          level: 'info',
          category: 'auth',
          message: 'QR code generated for Linked Devices pairing',
        });
      }

      if (connection === 'connecting' && this.status !== 'QR_REQUIRED') {
        await this.setStatus('CONNECTING');
      }

      if (connection === 'open') {
        this.qr = null;
        this.qrGeneratedAt = null;
        this.lastError = null;
        this.reconnectAttempts = 0;
        this.lastConnectedAt = Date.now();
        this.connectedSince = this.lastConnectedAt;

        const userJid = sock.user?.id ? jidNormalizedUser(sock.user.id) : '';
        this.account = {
          providerUserId: userJid,
          phoneNumber: extractPhoneFromJid(userJid),
          displayName: sock.user?.name ?? null,
        };

        await this.setStatus('CONNECTED');
        await this.emit({
          kind: 'log',
          level: 'info',
          category: 'auth',
          message: 'WhatsApp connected successfully',
        });
      }

      if (connection === 'close') {
        this.connectedSince = null;
        if (this.explicitDisconnect) return;

        const boom = lastDisconnect?.error as Boom | undefined;
        const statusCode = boom?.output?.statusCode;
        const reason = boom?.message || 'Connection closed';

        if (statusCode === DisconnectReason.loggedOut) {
          this.sock = null;
          this.qr = null;
          this.account = null;
          await fs.rm(this.opts.authDir, { recursive: true, force: true }).catch(() => undefined);
          await this.setStatus('LOGGED_OUT');
          await this.emit({
            kind: 'log',
            level: 'warn',
            category: 'auth',
            message: 'Session logged out from WhatsApp',
          });
          return;
        }

        if (this.status === 'QR_REQUIRED' && statusCode === DisconnectReason.timedOut) {
          this.sock = null;
          this.qr = null;
          this.lastError = 'QR code expired before scanning. Click Connect to generate a new QR code.';
          await this.setStatus('ERROR');
          await this.emit({
            kind: 'log',
            level: 'warn',
            category: 'auth',
            message: 'QR authentication timed out',
          });
          return;
        }

        if (statusCode === DisconnectReason.restartRequired) {
          this.sock = null;
          await this.setStatus('RECONNECTING');
          await this.emit({
            kind: 'log',
            level: 'info',
            category: 'gateway',
            message: 'Restart required by WhatsApp; reconnecting',
          });
          void this.connect();
          return;
        }

        this.sock = null;
        await this.scheduleReconnect(reason);
      }
    });

    sock.ev.on('chats.phoneNumberShare', async ({ lid, jid }) => {
      if (this.sock !== sock) return;
      const primary = jidNormalizedUser(jid);
      const alternate = jidNormalizedUser(lid);
      await this.emit({
        kind: 'identity_linked',
        primaryExternalId: primary,
        alternateExternalId: alternate,
        phoneNumber: extractPhoneFromJid(primary),
      });
    });

    sock.ev.on('contacts.upsert', async (contacts) => {
      if (this.sock !== sock) return;
      for (const c of contacts) {
        if (!c.id || !isDirectOneToOneJid(c.id)) continue;
        const norm = jidNormalizedUser(c.id);
        await this.emit({
          kind: 'contact',
          contact: {
            externalId: norm,
            alternateExternalId: c.lid ? jidNormalizedUser(c.lid) : null,
            phoneNumber: extractPhoneFromJid(norm),
            displayName: c.notify || c.name || c.verifiedName || null,
          },
        });
      }
    });

    sock.ev.on('messages.upsert', async ({ messages, type }) => {
      if (this.sock !== sock) return;
      const ownJid = sock.user?.id ? jidNormalizedUser(sock.user.id) : null;
      for (const msg of messages) {
        await this.processWAMessage(sock, msg, ownJid, type === 'notify');
      }
    });

    sock.ev.on('messages.update', async (updates) => {
      if (this.sock !== sock) return;
      for (const upd of updates) {
        if (!upd.key?.id || upd.update?.status === undefined) continue;
        await this.emit({
          kind: 'status',
          update: {
            providerMessageId: upd.key.id,
            deliveryStatus: mapBaileysStatusToDelivery(upd.update.status),
            timestamp: Date.now(),
          },
        });
      }
    });
  }

  private async processWAMessage(
    sock: WASocket,
    msg: WAMessage,
    ownJid: string | null,
    isRealtimeNotify: boolean,
  ): Promise<void> {
    const parsed = mapWAMessageToNormalized(msg, { ownJid, isRealtimeNotify });
    if (!parsed) return;

    let mediaBuffer: Buffer | null = null;
    let mediaSize: number | null = null;

    if (parsed.hasDownloadableMedia) {
      try {
        const downloaded = (await downloadMediaMessage(
          msg,
          'buffer',
          {},
          { logger: this.logger, reuploadRequest: sock.updateMediaMessage },
        )) as Buffer;
        if (downloaded && downloaded.length > 0 && downloaded.length <= this.opts.maxMediaSizeBytes) {
          mediaBuffer = downloaded;
          mediaSize = downloaded.length;
        }
      } catch (err) {
        const reason = err instanceof Error ? err.message : 'Media download failed';
        await this.emit({
          kind: 'log',
          level: 'warn',
          category: 'message',
          message: `Failed to download incoming media: ${reason}`,
        });
      }
    }

    await this.emit({
      kind: 'message',
      message: {
        providerMessageId: parsed.providerMessageId,
        conversationExternalId: parsed.conversationExternalId,
        alternateExternalId: parsed.alternateExternalId,
        phoneNumber: parsed.phoneNumber,
        senderExternalId: parsed.senderExternalId,
        direction: parsed.direction,
        messageType: parsed.messageType,
        content: parsed.content,
        mediaBuffer,
        mediaMimeType: parsed.mediaMimeType,
        mediaFileName: parsed.mediaFileName,
        mediaSize,
        timestamp: parsed.timestamp,
        displayName: parsed.displayName,
        isRealtimeNotify: parsed.isRealtimeNotify,
      },
    });
  }

  private async scheduleReconnect(reason: string): Promise<void> {
    const maxAttempts = 10;
    if (this.reconnectAttempts >= maxAttempts) {
      this.lastError = `Disconnected after ${maxAttempts} reconnect attempts: ${reason}`;
      await this.setStatus('ERROR');
      await this.emit({ kind: 'log', level: 'error', category: 'gateway', message: this.lastError });
      return;
    }

    this.reconnectAttempts += 1;
    const baseMs = Math.min(1000 * Math.pow(2, this.reconnectAttempts - 1), 30000);
    const jitterMs = Math.floor(Math.random() * 500);
    const delayMs = baseMs + jitterMs;

    await this.setStatus('RECONNECTING');
    await this.emit({
      kind: 'log',
      level: 'warn',
      category: 'gateway',
      message: `Connection lost (${reason}); reconnecting in ${Math.round(delayMs / 1000)}s (attempt ${this.reconnectAttempts}/${maxAttempts})`,
    });

    this.clearReconnectTimer();
    this.reconnectTimer = setTimeout(() => {
      void this.connect();
    }, delayMs);
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private async setStatus(status: ConnectionStatus): Promise<void> {
    this.status = status;
    await this.emit({ kind: 'state', snapshot: this.getSnapshot() });
  }

  private async emit(event: ProviderEvent): Promise<void> {
    if (this.eventHandler) {
      await this.eventHandler(event);
    }
  }
}
