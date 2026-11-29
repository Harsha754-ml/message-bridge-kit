import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type {
  ApiKeyDTO,
  ApiKeyScope,
  AuditLogDTO,
  ConnectionStatus,
  ContactDTO,
  ConversationDTO,
  DeliveryStatus,
  LeadStatus,
  MessageDirection,
  MessageDTO,
  MessageType,
  ProviderAccountInfo,
  ProviderId,
  WebhookDeliveryDTO,
  WebhookDTO,
  WebhookEventType,
} from '@messagebridge/contracts';

function id(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
}

function parseJsonArray<T>(raw: string): T[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export class GatewayRepository {
  constructor(private readonly db: DatabaseSync) {}

  healthCheck(): boolean {
    try {
      const row = this.db.prepare('SELECT 1 AS ok').get() as { ok?: number } | undefined;
      return row?.ok === 1;
    } catch {
      return false;
    }
  }

  ensureTenant(tenantId: string, name = tenantId): void {
    this.db
      .prepare(`INSERT OR IGNORE INTO tenants (id, name, created_at) VALUES (?, ?, ?)`)
      .run(tenantId, name, new Date().toISOString());
  }

  // ---- API Keys ----
  createApiKey(input: {
    tenantId: string;
    name: string;
    prefix: string;
    keyHash: string;
    scopes: ApiKeyScope[];
  }): ApiKeyDTO {
    const keyId = id('key');
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO api_keys (id, tenant_id, name, prefix, key_hash, scopes_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        keyId,
        input.tenantId,
        input.name,
        input.prefix,
        input.keyHash,
        JSON.stringify(input.scopes),
        now,
      );
    return this.getApiKeyById(input.tenantId, keyId)!;
  }

  getApiKeyById(tenantId: string, keyId: string): ApiKeyDTO | null {
    const row = this.db
      .prepare(`SELECT * FROM api_keys WHERE tenant_id = ? AND id = ?`)
      .get(tenantId, keyId) as Record<string, unknown> | undefined;
    return row ? this.mapApiKey(row) : null;
  }

  findActiveApiKeyByHash(keyHash: string): ApiKeyDTO | null {
    const row = this.db
      .prepare(`SELECT * FROM api_keys WHERE key_hash = ? AND revoked_at IS NULL`)
      .get(keyHash) as Record<string, unknown> | undefined;
    if (!row) return null;
    this.db
      .prepare(`UPDATE api_keys SET last_used_at = ? WHERE id = ?`)
      .run(new Date().toISOString(), String(row.id));
    return this.mapApiKey(row);
  }

  listApiKeys(tenantId: string): ApiKeyDTO[] {
    const rows = this.db
      .prepare(`SELECT * FROM api_keys WHERE tenant_id = ? ORDER BY created_at DESC`)
      .all(tenantId) as Record<string, unknown>[];
    return rows.map((r) => this.mapApiKey(r));
  }

  revokeApiKey(tenantId: string, keyId: string): ApiKeyDTO | null {
    const now = new Date().toISOString();
    this.db
      .prepare(`UPDATE api_keys SET revoked_at = ? WHERE tenant_id = ? AND id = ? AND revoked_at IS NULL`)
      .run(now, tenantId, keyId);
    return this.getApiKeyById(tenantId, keyId);
  }

  private mapApiKey(row: Record<string, unknown>): ApiKeyDTO {
    return {
      id: String(row.id),
      tenantId: String(row.tenant_id),
      name: String(row.name),
      prefix: String(row.prefix),
      scopes: parseJsonArray<ApiKeyScope>(String(row.scopes_json)),
      revokedAt: row.revoked_at ? String(row.revoked_at) : null,
      lastUsedAt: row.last_used_at ? String(row.last_used_at) : null,
      createdAt: String(row.created_at),
    };
  }

  // ---- Connections ----
  createConnection(input: {
    tenantId: string;
    providerId: ProviderId;
    label: string;
  }): { id: string; tenantId: string; providerId: ProviderId; label: string; createdAt: string; updatedAt: string } {
    const connId = id('con');
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO connections (id, tenant_id, provider_id, label, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, 'DISCONNECTED', ?, ?)`,
      )
      .run(connId, input.tenantId, input.providerId, input.label, now, now);
    return {
      id: connId,
      tenantId: input.tenantId,
      providerId: input.providerId,
      label: input.label,
      createdAt: now,
      updatedAt: now,
    };
  }

  listConnections(tenantId?: string): Array<{
    id: string;
    tenantId: string;
    providerId: ProviderId;
    label: string;
    status: ConnectionStatus;
    account: ProviderAccountInfo | null;
    lastError: string | null;
    lastConnectedAt: number | null;
    createdAt: string;
    updatedAt: string;
  }> {
    const rows = (
      tenantId
        ? this.db.prepare(`SELECT * FROM connections WHERE tenant_id = ? ORDER BY created_at ASC`).all(tenantId)
        : this.db.prepare(`SELECT * FROM connections ORDER BY created_at ASC`).all()
    ) as Record<string, unknown>[];

    return rows.map((r) => ({
      id: String(r.id),
      tenantId: String(r.tenant_id),
      providerId: String(r.provider_id) as ProviderId,
      label: String(r.label),
      status: String(r.status) as ConnectionStatus,
      account: r.account_json ? (JSON.parse(String(r.account_json)) as ProviderAccountInfo) : null,
      lastError: r.last_error ? String(r.last_error) : null,
      lastConnectedAt: typeof r.last_connected_at === 'number' ? r.last_connected_at : null,
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    }));
  }

  getConnection(tenantId: string, connectionId: string) {
    return this.listConnections(tenantId).find((c) => c.id === connectionId) ?? null;
  }

  updateConnectionState(
    connectionId: string,
    state: {
      status: ConnectionStatus;
      account?: ProviderAccountInfo | null;
      lastError?: string | null;
      lastConnectedAt?: number | null;
    },
  ): void {
    const now = new Date().toISOString();
    this.db
      .prepare(
        `UPDATE connections
         SET status = ?, account_json = ?, last_error = ?, last_connected_at = COALESCE(?, last_connected_at), updated_at = ?
         WHERE id = ?`,
      )
      .run(
        state.status,
        state.account ? JSON.stringify(state.account) : null,
        state.lastError ?? null,
        state.lastConnectedAt ?? null,
        now,
        connectionId,
      );
  }

  // ---- Contacts ----
  findContactByExternalId(
    tenantId: string,
    connectionId: string,
    externalId: string,
    alternateExternalId?: string | null,
  ): ContactDTO | null {
    const row = this.db
      .prepare(
        `SELECT * FROM contacts
         WHERE tenant_id = ? AND connection_id = ?
           AND (external_id = ? OR alternate_external_id = ?
             OR (? IS NOT NULL AND (external_id = ? OR alternate_external_id = ?)))
         LIMIT 1`,
      )
      .get(
        tenantId,
        connectionId,
        externalId,
        externalId,
        alternateExternalId ?? null,
        alternateExternalId ?? null,
        alternateExternalId ?? null,
      ) as Record<string, unknown> | undefined;
    return row ? this.mapContact(row) : null;
  }

  getContactById(tenantId: string, contactId: string): ContactDTO | null {
    const row = this.db
      .prepare(`SELECT * FROM contacts WHERE tenant_id = ? AND id = ?`)
      .get(tenantId, contactId) as Record<string, unknown> | undefined;
    return row ? this.mapContact(row) : null;
  }

  listContacts(tenantId: string, search?: string): ContactDTO[] {
    if (search && search.trim()) {
      const q = `%${search.trim().toLowerCase()}%`;
      const rows = this.db
        .prepare(
          `SELECT * FROM contacts
           WHERE tenant_id = ? AND (
             LOWER(COALESCE(custom_name, display_name, '')) LIKE ?
             OR LOWER(COALESCE(phone_number, '')) LIKE ?
             OR LOWER(external_id) LIKE ?
             OR LOWER(COALESCE(email, '')) LIKE ?
           )
           ORDER BY updated_at DESC`,
        )
        .all(tenantId, q, q, q, q) as Record<string, unknown>[];
      return rows.map((r) => this.mapContact(r));
    }
    const rows = this.db
      .prepare(`SELECT * FROM contacts WHERE tenant_id = ? ORDER BY updated_at DESC`)
      .all(tenantId) as Record<string, unknown>[];
    return rows.map((r) => this.mapContact(r));
  }

  upsertContact(input: {
    tenantId: string;
    connectionId: string;
    externalId: string;
    alternateExternalId?: string | null;
    phoneNumber?: string | null;
    displayName?: string | null;
  }): ContactDTO {
    const now = new Date().toISOString();
    const existing = this.findContactByExternalId(
      input.tenantId,
      input.connectionId,
      input.externalId,
      input.alternateExternalId,
    );

    if (existing) {
      const nextPrimary =
        existing.externalId.endsWith('@lid') && input.externalId.endsWith('@s.whatsapp.net')
          ? input.externalId
          : existing.externalId;
      const nextAlt =
        input.alternateExternalId ??
        existing.alternateExternalId ??
        (input.externalId.endsWith('@lid') ? input.externalId : null);
      const nextPhone = input.phoneNumber ?? existing.phoneNumber;
      const nextName =
        input.displayName && input.displayName.trim() ? input.displayName.trim() : existing.displayName;

      this.db
        .prepare(
          `UPDATE contacts
           SET external_id = ?, alternate_external_id = ?, phone_number = ?, display_name = ?, updated_at = ?
           WHERE id = ? AND tenant_id = ?`,
        )
        .run(nextPrimary, nextAlt, nextPhone, nextName, now, existing.id, input.tenantId);

      return this.getContactById(input.tenantId, existing.id)!;
    }

    const contactId = id('cnt');
    const alt =
      input.alternateExternalId ?? (input.externalId.endsWith('@lid') ? input.externalId : null);

    this.db
      .prepare(
        `INSERT INTO contacts (id, tenant_id, connection_id, external_id, alternate_external_id, phone_number, display_name, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        contactId,
        input.tenantId,
        input.connectionId,
        input.externalId,
        alt,
        input.phoneNumber ?? null,
        input.displayName ?? null,
        now,
        now,
      );

    return this.getContactById(input.tenantId, contactId)!;
  }

  linkIdentity(
    tenantId: string,
    connectionId: string,
    primaryExternalId: string,
    alternateExternalId: string,
    phoneNumber: string | null,
  ): void {
    const now = new Date().toISOString();
    const byPrimary = this.findContactByExternalId(tenantId, connectionId, primaryExternalId);
    const byAlt = this.findContactByExternalId(tenantId, connectionId, alternateExternalId);

    if (byPrimary && !byAlt) {
      this.db
        .prepare(
          `UPDATE contacts SET alternate_external_id = ?, phone_number = COALESCE(phone_number, ?), updated_at = ? WHERE id = ?`,
        )
        .run(alternateExternalId, phoneNumber, now, byPrimary.id);
    } else if (byAlt && !byPrimary) {
      this.db
        .prepare(
          `UPDATE contacts SET external_id = ?, alternate_external_id = ?, phone_number = COALESCE(phone_number, ?), updated_at = ? WHERE id = ?`,
        )
        .run(primaryExternalId, alternateExternalId, phoneNumber, now, byAlt.id);
      this.db
        .prepare(`UPDATE conversations SET external_id = ?, updated_at = ? WHERE contact_id = ? AND tenant_id = ?`)
        .run(primaryExternalId, now, byAlt.id, tenantId);
    }
  }

  updateContactCrm(
    tenantId: string,
    contactId: string,
    fields: {
      customName?: string | null;
      email?: string | null;
      notes?: string | null;
      labels?: string[];
      leadStatus?: LeadStatus;
      assignedTo?: string | null;
    },
  ): ContactDTO | null {
    const existing = this.getContactById(tenantId, contactId);
    if (!existing) return null;

    const now = new Date().toISOString();
    this.db
      .prepare(
        `UPDATE contacts
         SET custom_name = ?, email = ?, notes = ?, labels_json = ?, lead_status = ?, assigned_to = ?, updated_at = ?
         WHERE id = ? AND tenant_id = ?`,
      )
      .run(
        fields.customName !== undefined ? fields.customName || null : existing.customName,
        fields.email !== undefined ? fields.email || null : existing.email,
        fields.notes !== undefined ? fields.notes ?? null : existing.notes,
        fields.labels !== undefined ? JSON.stringify(fields.labels) : JSON.stringify(existing.labels),
        fields.leadStatus ?? existing.leadStatus,
        fields.assignedTo !== undefined ? fields.assignedTo || null : existing.assignedTo,
        now,
        contactId,
        tenantId,
      );

    return this.getContactById(tenantId, contactId);
  }

  private mapContact(row: Record<string, unknown>): ContactDTO {
    return {
      id: String(row.id),
      tenantId: String(row.tenant_id),
      connectionId: String(row.connection_id),
      externalId: String(row.external_id),
      alternateExternalId: row.alternate_external_id ? String(row.alternate_external_id) : null,
      phoneNumber: row.phone_number ? String(row.phone_number) : null,
      displayName: row.display_name ? String(row.display_name) : null,
      customName: row.custom_name ? String(row.custom_name) : null,
      email: row.email ? String(row.email) : null,
      notes: row.notes ? String(row.notes) : null,
      labels: parseJsonArray<string>(String(row.labels_json)),
      leadStatus: (String(row.lead_status) as LeadStatus) || 'new',
      assignedTo: row.assigned_to ? String(row.assigned_to) : null,
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    };
  }

  // ---- Conversations ----
  getOrCreateConversation(
    tenantId: string,
    connectionId: string,
    contact: ContactDTO,
    externalId: string,
  ): ConversationDTO {
    const existing = this.db
      .prepare(
        `SELECT * FROM conversations
         WHERE tenant_id = ? AND connection_id = ? AND (contact_id = ? OR external_id = ?)
         LIMIT 1`,
      )
      .get(tenantId, connectionId, contact.id, externalId) as Record<string, unknown> | undefined;

    if (existing) {
      return this.getConversationById(tenantId, String(existing.id))!;
    }

    const convId = id('cnv');
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO conversations (id, tenant_id, connection_id, external_id, contact_id, last_message_type, unread_count, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 'text', 0, ?, ?)`,
      )
      .run(convId, tenantId, connectionId, externalId, contact.id, now, now);

    return this.getConversationById(tenantId, convId)!;
  }

  getConversationById(tenantId: string, conversationId: string): ConversationDTO | null {
    const row = this.db
      .prepare(`SELECT * FROM conversations WHERE tenant_id = ? AND id = ?`)
      .get(tenantId, conversationId) as Record<string, unknown> | undefined;
    if (!row) return null;
    const contact = this.getContactById(tenantId, String(row.contact_id));
    if (!contact) return null;
    return {
      id: String(row.id),
      tenantId: String(row.tenant_id),
      connectionId: String(row.connection_id),
      externalId: String(row.external_id),
      contactId: String(row.contact_id),
      lastMessage: row.last_message ? String(row.last_message) : null,
      lastMessageType: String(row.last_message_type) as MessageType,
      lastMessageAt: row.last_message_at ? String(row.last_message_at) : null,
      unreadCount: Number(row.unread_count ?? 0),
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
      contact,
    };
  }

  listConversations(
    tenantId: string,
    params?: { search?: string; unreadOnly?: boolean; limit?: number; offset?: number },
  ): ConversationDTO[] {
    const conditions = ['c.tenant_id = ?'];
    const args: (string | number)[] = [tenantId];

    if (params?.unreadOnly) {
      conditions.push('c.unread_count > 0');
    }
    if (params?.search && params.search.trim()) {
      const q = `%${params.search.trim().toLowerCase()}%`;
      conditions.push(`(
        LOWER(COALESCE(ct.custom_name, ct.display_name, '')) LIKE ?
        OR LOWER(COALESCE(ct.phone_number, '')) LIKE ?
        OR LOWER(c.external_id) LIKE ?
        OR LOWER(COALESCE(c.last_message, '')) LIKE ?
      )`);
      args.push(q, q, q, q);
    }

    const limit = Math.min(params?.limit ?? 50, 200);
    const offset = Math.max(params?.offset ?? 0, 0);
    args.push(limit, offset);

    const rows = this.db
      .prepare(
        `SELECT c.id FROM conversations c
         INNER JOIN contacts ct ON ct.id = c.contact_id
         WHERE ${conditions.join(' AND ')}
         ORDER BY COALESCE(c.last_message_at, c.created_at) DESC
         LIMIT ? OFFSET ?`,
      )
      .all(...args) as Array<{ id: string }>;

    return rows
      .map((r) => this.getConversationById(tenantId, r.id))
      .filter((c): c is ConversationDTO => c !== null);
  }

  markConversationRead(tenantId: string, conversationId: string): ConversationDTO | null {
    this.db
      .prepare(`UPDATE conversations SET unread_count = 0, updated_at = ? WHERE tenant_id = ? AND id = ?`)
      .run(new Date().toISOString(), tenantId, conversationId);
    return this.getConversationById(tenantId, conversationId);
  }

  // ---- Media & Messages ----
  createMediaItem(input: {
    tenantId: string;
    connectionId: string;
    storedFilename: string;
    mimeType: string;
    originalName: string | null;
    sizeBytes: number;
  }): string {
    const mediaId = id('med');
    this.db
      .prepare(
        `INSERT INTO media_items (id, tenant_id, connection_id, stored_filename, mime_type, original_name, size_bytes, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        mediaId,
        input.tenantId,
        input.connectionId,
        input.storedFilename,
        input.mimeType,
        input.originalName,
        input.sizeBytes,
        new Date().toISOString(),
      );
    return mediaId;
  }

  getMediaItem(tenantId: string, mediaId: string): {
    id: string;
    storedFilename: string;
    mimeType: string;
    originalName: string | null;
  } | null {
    const row = this.db
      .prepare(`SELECT * FROM media_items WHERE tenant_id = ? AND id = ?`)
      .get(tenantId, mediaId) as Record<string, unknown> | undefined;
    if (!row) return null;
    return {
      id: String(row.id),
      storedFilename: String(row.stored_filename),
      mimeType: String(row.mime_type),
      originalName: row.original_name ? String(row.original_name) : null,
    };
  }

  insertMessageIfAbsent(input: {
    tenantId: string;
    connectionId: string;
    conversationId: string;
    providerMessageId: string;
    senderExternalId: string;
    messageType: MessageType;
    content: string | null;
    mediaId?: string | null;
    mediaMimeType?: string | null;
    mediaFileName?: string | null;
    mediaSize?: number | null;
    direction: MessageDirection;
    timestampMs: number;
    deliveryStatus: DeliveryStatus;
    incrementUnread: boolean;
  }): { message: MessageDTO; inserted: boolean; conversation: ConversationDTO } {
    const existing = this.db
      .prepare(
        `SELECT * FROM messages WHERE tenant_id = ? AND connection_id = ? AND provider_message_id = ?`,
      )
      .get(input.tenantId, input.connectionId, input.providerMessageId) as
      | Record<string, unknown>
      | undefined;

    if (existing) {
      return {
        message: this.mapMessage(existing),
        inserted: false,
        conversation: this.getConversationById(input.tenantId, String(existing.conversation_id))!,
      };
    }

    const msgId = id('msg');
    const now = new Date().toISOString();
    const tsIso = new Date(input.timestampMs).toISOString();

    this.db
      .prepare(
        `INSERT INTO messages (
          id, tenant_id, connection_id, conversation_id, provider_message_id, sender_external_id,
          message_type, content, media_id, media_mime_type, media_file_name, media_size,
          direction, timestamp, delivery_status, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        msgId,
        input.tenantId,
        input.connectionId,
        input.conversationId,
        input.providerMessageId,
        input.senderExternalId,
        input.messageType,
        input.content,
        input.mediaId ?? null,
        input.mediaMimeType ?? null,
        input.mediaFileName ?? null,
        input.mediaSize ?? null,
        input.direction,
        tsIso,
        input.deliveryStatus,
        now,
      );

    const preview =
      input.content && input.content.trim().length > 0
        ? input.content.trim().slice(0, 140)
        : `[${input.messageType}]`;

    const conv = this.getConversationById(input.tenantId, input.conversationId)!;
    const shouldUpdateLast = !conv.lastMessageAt || tsIso >= conv.lastMessageAt;

    if (shouldUpdateLast) {
      this.db
        .prepare(
          `UPDATE conversations
           SET last_message = ?, last_message_type = ?, last_message_at = ?,
               unread_count = unread_count + ?, updated_at = ?
           WHERE id = ? AND tenant_id = ?`,
        )
        .run(
          preview,
          input.messageType,
          tsIso,
          input.incrementUnread ? 1 : 0,
          now,
          input.conversationId,
          input.tenantId,
        );
    } else if (input.incrementUnread) {
      this.db
        .prepare(
          `UPDATE conversations SET unread_count = unread_count + 1, updated_at = ? WHERE id = ? AND tenant_id = ?`,
        )
        .run(now, input.conversationId, input.tenantId);
    }

    const insertedRow = this.db
      .prepare(`SELECT * FROM messages WHERE id = ?`)
      .get(msgId) as Record<string, unknown>;

    return {
      message: this.mapMessage(insertedRow),
      inserted: true,
      conversation: this.getConversationById(input.tenantId, input.conversationId)!,
    };
  }

  updateMessageStatus(
    tenantId: string,
    connectionId: string,
    providerMessageId: string,
    deliveryStatus: DeliveryStatus,
  ): MessageDTO | null {
    const existing = this.db
      .prepare(
        `SELECT * FROM messages WHERE tenant_id = ? AND connection_id = ? AND provider_message_id = ?`,
      )
      .get(tenantId, connectionId, providerMessageId) as Record<string, unknown> | undefined;
    if (!existing) return null;

    this.db
      .prepare(`UPDATE messages SET delivery_status = ? WHERE id = ?`)
      .run(deliveryStatus, String(existing.id));

    const updated = this.db
      .prepare(`SELECT * FROM messages WHERE id = ?`)
      .get(String(existing.id)) as Record<string, unknown>;
    return this.mapMessage(updated);
  }

  listMessages(tenantId: string, conversationId: string, limit = 200): MessageDTO[] {
    const rows = this.db
      .prepare(
        `SELECT * FROM (
           SELECT * FROM messages
           WHERE tenant_id = ? AND conversation_id = ?
           ORDER BY timestamp DESC, id DESC
           LIMIT ?
         ) ORDER BY timestamp ASC, id ASC`,
      )
      .all(tenantId, conversationId, limit) as Record<string, unknown>[];
    return rows.map((r) => this.mapMessage(r));
  }

  private mapMessage(row: Record<string, unknown>): MessageDTO {
    return {
      id: String(row.id),
      tenantId: String(row.tenant_id),
      connectionId: String(row.connection_id),
      conversationId: String(row.conversation_id),
      providerMessageId: String(row.provider_message_id),
      senderExternalId: String(row.sender_external_id),
      messageType: String(row.message_type) as MessageType,
      content: row.content ? String(row.content) : null,
      mediaId: row.media_id ? String(row.media_id) : null,
      mediaMimeType: row.media_mime_type ? String(row.media_mime_type) : null,
      mediaFileName: row.media_file_name ? String(row.media_file_name) : null,
      mediaSize: typeof row.media_size === 'number' ? row.media_size : null,
      direction: String(row.direction) as MessageDirection,
      timestamp: String(row.timestamp),
      deliveryStatus: String(row.delivery_status) as DeliveryStatus,
      createdAt: String(row.created_at),
    };
  }

  // ---- Idempotency ----
  getIdempotencyResult(
    tenantId: string,
    key: string,
  ): { status: number; body: unknown } | null {
    const row = this.db
      .prepare(`SELECT response_status, response_body FROM idempotency_keys WHERE tenant_id = ? AND idempotency_key = ?`)
      .get(tenantId, key) as { response_status: number; response_body: string } | undefined;
    if (!row) return null;
    return { status: row.response_status, body: JSON.parse(row.response_body) };
  }

  saveIdempotencyResult(
    tenantId: string,
    key: string,
    status: number,
    body: unknown,
  ): void {
    this.db
      .prepare(
        `INSERT OR IGNORE INTO idempotency_keys (tenant_id, idempotency_key, response_status, response_body, created_at)
         VALUES (?, ?, ?, ?, ?)`,
      )
      .run(tenantId, key, status, JSON.stringify(body), new Date().toISOString());
  }

  // ---- Webhooks & Outbox ----
  createWebhook(input: {
    tenantId: string;
    url: string;
    events: WebhookEventType[];
    secretEncrypted: string;
    secretPreview: string;
  }): WebhookDTO {
    const whId = id('wh');
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO webhooks (id, tenant_id, url, events_json, secret_encrypted, active, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 1, ?, ?)`,
      )
      .run(
        whId,
        input.tenantId,
        input.url,
        JSON.stringify(input.events),
        input.secretEncrypted,
        now,
        now,
      );
    return {
      id: whId,
      tenantId: input.tenantId,
      url: input.url,
      events: input.events,
      active: true,
      secretPreview: input.secretPreview,
      createdAt: now,
      updatedAt: now,
    };
  }

  listWebhooks(tenantId: string): WebhookDTO[] {
    const rows = this.db
      .prepare(`SELECT * FROM webhooks WHERE tenant_id = ? ORDER BY created_at DESC`)
      .all(tenantId) as Record<string, unknown>[];
    return rows.map((r) => ({
      id: String(r.id),
      tenantId: String(r.tenant_id),
      url: String(r.url),
      events: parseJsonArray<WebhookEventType>(String(r.events_json)),
      active: Boolean(r.active),
      secretPreview: 'whsec_••••••••',
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    }));
  }

  deleteWebhook(tenantId: string, webhookId: string): boolean {
    const res = this.db
      .prepare(`DELETE FROM webhooks WHERE tenant_id = ? AND id = ?`)
      .run(tenantId, webhookId);
    return Number(res.changes) > 0;
  }

  findActiveWebhooksForEvent(
    tenantId: string,
    eventType: WebhookEventType,
  ): Array<{ id: string; url: string; secretEncrypted: string }> {
    const rows = this.db
      .prepare(`SELECT * FROM webhooks WHERE tenant_id = ? AND active = 1`)
      .all(tenantId) as Record<string, unknown>[];
    return rows
      .filter((r) => parseJsonArray<WebhookEventType>(String(r.events_json)).includes(eventType))
      .map((r) => ({
        id: String(r.id),
        url: String(r.url),
        secretEncrypted: String(r.secret_encrypted),
      }));
  }

  enqueueWebhookDelivery(input: {
    webhookId: string;
    tenantId: string;
    eventId: string;
    eventType: WebhookEventType;
    payloadJson: string;
  }): string {
    const delivId = id('del');
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO webhook_deliveries (id, webhook_id, tenant_id, event_id, event_type, payload_json, status, attempts, next_attempt_at, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 'pending', 0, ?, ?, ?)`,
      )
      .run(delivId, input.webhookId, input.tenantId, input.eventId, input.eventType, input.payloadJson, now, now, now);
    return delivId;
  }

  listDueWebhookDeliveries(limit = 20): Array<{
    id: string;
    webhookId: string;
    tenantId: string;
    eventId: string;
    eventType: WebhookEventType;
    payloadJson: string;
    attempts: number;
    url: string;
    secretEncrypted: string;
  }> {
    const now = new Date().toISOString();
    const rows = this.db
      .prepare(
        `SELECT d.*, w.url, w.secret_encrypted
         FROM webhook_deliveries d
         INNER JOIN webhooks w ON w.id = d.webhook_id
         WHERE d.status IN ('pending', 'failed')
           AND (d.next_attempt_at IS NULL OR d.next_attempt_at <= ?)
         ORDER BY d.created_at ASC
         LIMIT ?`,
      )
      .all(now, limit) as Record<string, unknown>[];

    return rows.map((r) => ({
      id: String(r.id),
      webhookId: String(r.webhook_id),
      tenantId: String(r.tenant_id),
      eventId: String(r.event_id),
      eventType: String(r.event_type) as WebhookEventType,
      payloadJson: String(r.payload_json),
      attempts: Number(r.attempts),
      url: String(r.url),
      secretEncrypted: String(r.secret_encrypted),
    }));
  }

  markWebhookDeliveryResult(input: {
    deliveryId: string;
    status: 'delivered' | 'failed' | 'dead_letter';
    attempts: number;
    httpStatus: number | null;
    error: string | null;
    nextAttemptAt: string | null;
  }): void {
    this.db
      .prepare(
        `UPDATE webhook_deliveries
         SET status = ?, attempts = ?, last_http_status = ?, last_error = ?, next_attempt_at = ?, updated_at = ?
         WHERE id = ?`,
      )
      .run(
        input.status,
        input.attempts,
        input.httpStatus,
        input.error,
        input.nextAttemptAt,
        new Date().toISOString(),
        input.deliveryId,
      );
  }

  listWebhookDeliveries(tenantId: string, webhookId?: string): WebhookDeliveryDTO[] {
    const rows = (
      webhookId
        ? this.db
            .prepare(
              `SELECT * FROM webhook_deliveries WHERE tenant_id = ? AND webhook_id = ? ORDER BY created_at DESC LIMIT 100`,
            )
            .all(tenantId, webhookId)
        : this.db
            .prepare(
              `SELECT * FROM webhook_deliveries WHERE tenant_id = ? ORDER BY created_at DESC LIMIT 100`,
            )
            .all(tenantId)
    ) as Record<string, unknown>[];

    return rows.map((r) => ({
      id: String(r.id),
      webhookId: String(r.webhook_id),
      tenantId: String(r.tenant_id),
      eventId: String(r.event_id),
      eventType: String(r.event_type) as WebhookEventType,
      status: String(r.status) as WebhookDeliveryDTO['status'],
      attempts: Number(r.attempts),
      lastHttpStatus: typeof r.last_http_status === 'number' ? r.last_http_status : null,
      lastError: r.last_error ? String(r.last_error) : null,
      nextAttemptAt: r.next_attempt_at ? String(r.next_attempt_at) : null,
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    }));
  }

  // ---- Audit Logs ----
  addAuditLog(input: {
    tenantId: string;
    actor: string;
    action: string;
    resourceType: string;
    resourceId: string;
    metadata?: Record<string, string | number | boolean | null>;
  }): AuditLogDTO {
    const logId = id('aud');
    const now = new Date().toISOString();
    const metadata = input.metadata ?? {};
    this.db
      .prepare(
        `INSERT INTO audit_logs (id, tenant_id, actor, action, resource_type, resource_id, metadata_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        logId,
        input.tenantId,
        input.actor,
        input.action,
        input.resourceType,
        input.resourceId,
        JSON.stringify(metadata),
        now,
      );
    return {
      id: logId,
      tenantId: input.tenantId,
      actor: input.actor,
      action: input.action,
      resourceType: input.resourceType,
      resourceId: input.resourceId,
      metadata,
      createdAt: now,
    };
  }

  listAuditLogs(tenantId: string, limit = 100): AuditLogDTO[] {
    const rows = this.db
      .prepare(`SELECT * FROM audit_logs WHERE tenant_id = ? ORDER BY created_at DESC LIMIT ?`)
      .all(tenantId, limit) as Record<string, unknown>[];
    return rows.map((r) => ({
      id: String(r.id),
      tenantId: String(r.tenant_id),
      actor: String(r.actor),
      action: String(r.action),
      resourceType: String(r.resource_type),
      resourceId: String(r.resource_id),
      metadata: JSON.parse(String(r.metadata_json)) as Record<
        string,
        string | number | boolean | null
      >,
      createdAt: String(r.created_at),
    }));
  }

  // ---- Stats, Retention & Export ----
  getStats(tenantId: string) {
    const conv = this.db
      .prepare(
        `SELECT COUNT(*) AS total, SUM(CASE WHEN unread_count > 0 THEN 1 ELSE 0 END) AS unread
         FROM conversations WHERE tenant_id = ?`,
      )
      .get(tenantId) as { total: number; unread: number | null };

    const contacts = this.db
      .prepare(`SELECT COUNT(*) AS total FROM contacts WHERE tenant_id = ?`)
      .get(tenantId) as { total: number };

    const msgs = this.db
      .prepare(
        `SELECT
           SUM(CASE WHEN direction = 'inbound' THEN 1 ELSE 0 END) AS inbound_count,
           SUM(CASE WHEN direction = 'outbound' THEN 1 ELSE 0 END) AS outbound_count,
           MAX(CASE WHEN direction = 'inbound' THEN timestamp ELSE NULL END) AS last_received_at,
           MAX(CASE WHEN direction = 'outbound' THEN timestamp ELSE NULL END) AS last_sent_at
         FROM messages WHERE tenant_id = ?`,
      )
      .get(tenantId) as {
      inbound_count: number | null;
      outbound_count: number | null;
      last_received_at: string | null;
      last_sent_at: string | null;
    };

    const wh = this.db
      .prepare(
        `SELECT
           SUM(CASE WHEN status IN ('pending', 'failed') THEN 1 ELSE 0 END) AS pending_count,
           SUM(CASE WHEN status = 'dead_letter' THEN 1 ELSE 0 END) AS dead_count
         FROM webhook_deliveries WHERE tenant_id = ?`,
      )
      .get(tenantId) as { pending_count: number | null; dead_count: number | null };

    return {
      totalConversations: conv.total ?? 0,
      unreadConversations: conv.unread ?? 0,
      totalContacts: contacts.total ?? 0,
      incomingMessages: msgs.inbound_count ?? 0,
      outgoingMessages: msgs.outbound_count ?? 0,
      pendingWebhooks: wh.pending_count ?? 0,
      deadLetterWebhooks: wh.dead_count ?? 0,
      lastReceivedAt: msgs.last_received_at ?? null,
      lastSentAt: msgs.last_sent_at ?? null,
    };
  }

  purgeMessagesOlderThan(tenantId: string, olderThanDays: number): number {
    const cutoff = new Date(Date.now() - olderThanDays * 86400 * 1000).toISOString();
    const res = this.db
      .prepare(`DELETE FROM messages WHERE tenant_id = ? AND timestamp < ?`)
      .run(tenantId, cutoff);
    return Number(res.changes);
  }

  exportTenantData(tenantId: string) {
    return {
      exportedAt: new Date().toISOString(),
      tenantId,
      connections: this.listConnections(tenantId),
      contacts: this.listContacts(tenantId),
      conversations: this.listConversations(tenantId, { limit: 200 }),
      webhooks: this.listWebhooks(tenantId),
      auditLogs: this.listAuditLogs(tenantId, 200),
    };
  }
}
