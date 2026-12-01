import fs from 'node:fs';
import path from 'node:path';
import type { FastifyInstance, FastifyReply } from 'fastify';
import type { Server as SocketIOServer } from 'socket.io';
import {
  CreateApiKeySchema,
  CreateConnectionSchema,
  CreateScopedTokenSchema,
  CreateWebhookSchema,
  ProviderError,
  RetentionPolicySchema,
  SendTextSchema,
  SOCKET_EVENTS,
  StartConversationSchema,
  UpdateContactSchema,
} from '@messagebridge/contracts';
import type { GatewayRepository } from '../database/repositories';
import { DEMO_TENANT_ID, DemoStore } from '../demo/demoStore';
import { createAuthHook, requireScope } from '../security/authMiddleware';
import {
  encryptSecret,
  generateApiKey,
  generateWebhookSecret,
  signScopedToken,
} from '../security/crypto';
import type { GatewayManager } from '../services/gatewayManager';

const ALLOWED_MEDIA_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'video/mp4',
  'video/webm',
  'audio/ogg',
  'audio/mpeg',
  'audio/mp4',
  'audio/wav',
  'application/pdf',
  'text/plain',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

function handleProviderError(reply: FastifyReply, err: unknown) {
  if (err instanceof ProviderError) {
    return reply.code(err.httpStatus).send({
      error: { code: err.code, message: err.message, retryable: err.retryable },
    });
  }
  const msg = err instanceof Error ? err.message : 'Internal server error';
  return reply.code(500).send({ error: { code: 'PROVIDER_ERROR', message: msg } });
}

export function registerV1Routes(
  app: FastifyInstance,
  deps: {
    repo: GatewayRepository;
    manager: GatewayManager;
    io: SocketIOServer;
    mediaStorageDir: string;
    maxMediaSizeBytes: number;
    sessionEncryptionKey: string;
    scopedTokenSecret: string;
    bootstrapAdminKey: string;
    adapterRpcSecret: string;
    dbProfile: 'sqlite' | 'postgres';
    startedAt: number;
  },
): void {
  const {
    repo,
    manager,
    io,
    mediaStorageDir,
    maxMediaSizeBytes,
    sessionEncryptionKey,
    scopedTokenSecret,
    bootstrapAdminKey,
    adapterRpcSecret,
    dbProfile,
    startedAt,
  } = deps;

  const authenticate = createAuthHook({
    repo,
    scopedTokenSecret,
    bootstrapAdminKey,
  });

  const demoStore = new DemoStore();

  // Public readiness check (no secrets)
  app.get('/v1/health', async () => {
    const databaseHealthy = repo.healthCheck();
    return {
      ok: databaseHealthy,
      gatewayHealthy: true,
      databaseHealthy,
      dbProfile,
      uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
    };
  });

  // Internal HTTP/RPC callback from independent adapter sidecar
  app.post('/internal/v1/adapter-events', async (req, reply) => {
    if (req.headers['x-adapter-secret'] !== adapterRpcSecret) {
      return reply.code(401).send({ error: { code: 'UNAUTHORIZED', message: 'Invalid adapter secret' } });
    }
    const body = req.body as {
      tenantId: string;
      connectionId: string;
      event: Record<string, unknown>;
    };
    if (!body?.tenantId || !body?.connectionId || !body?.event) {
      return reply.code(400).send({ error: { code: 'VALIDATION_ERROR', message: 'Invalid event payload' } });
    }
    const ev = body.event as unknown as Parameters<typeof manager.handleRemoteProviderEvent>[2];
    if (
      ev.kind === 'message' &&
      typeof (ev.message as unknown as { mediaBufferBase64?: string }).mediaBufferBase64 === 'string'
    ) {
      ev.message.mediaBuffer = Buffer.from(
        (ev.message as unknown as { mediaBufferBase64: string }).mediaBufferBase64,
        'base64',
      );
    }
    await manager.handleRemoteProviderEvent(body.tenantId, body.connectionId, ev);
    return { ok: true };
  });

  // All other /v1 routes require tenant-scoped authentication
  app.register(async function protectedV1(scoped) {
    scoped.addHook('preHandler', authenticate);

    // ---- Scoped short-lived tokens for browser/React ----
    scoped.post('/v1/tokens/scoped', async (req, reply) => {
      const parsed = CreateScopedTokenSchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        return reply.code(400).send({
          error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message },
        });
      }
      const auth = req.auth!;
      const allowedScopes = auth.scopes.includes('admin')
        ? parsed.data.scopes
        : parsed.data.scopes.filter((s) => auth.scopes.includes(s));

      const exp = Math.floor(Date.now() / 1000) + parsed.data.ttlSeconds;
      const token = signScopedToken(
        {
          sub: auth.actor,
          tenantId: auth.tenantId,
          scopes: allowedScopes,
          exp,
        },
        scopedTokenSecret,
      );
      return { token, expiresAt: new Date(exp * 1000).toISOString(), scopes: allowedScopes };
    });

    // ---- Demo Mode Reset (ten_demo only) ----
    scoped.post('/v1/demo/reset', async (req, reply) => {
      if (req.auth!.tenantId !== DEMO_TENANT_ID) {
        return reply.code(403).send({
          error: { code: 'FORBIDDEN', message: 'Demo reset is only available for ten_demo' },
        });
      }
      demoStore.reset();
      return { reset: true };
    });

    // ---- Connections ----
    scoped.get(
      '/v1/connections',
      { preHandler: requireScope('connections:read') },
      async (req) => {
        if (req.auth!.tenantId === DEMO_TENANT_ID) {
          return { data: demoStore.getConnections() };
        }
        return { data: manager.listConnections(req.auth!.tenantId) };
      },
    );

    scoped.post(
      '/v1/connections',
      { preHandler: requireScope('connections:write') },
      async (req, reply) => {
        const parsed = CreateConnectionSchema.safeParse(req.body);
        if (!parsed.success) {
          return reply.code(400).send({
            error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message },
          });
        }
        const conn = manager.createConnection(
          req.auth!.tenantId,
          parsed.data.providerId,
          parsed.data.label,
          req.auth!.actor,
        );
        return reply.code(201).send(conn);
      },
    );

    scoped.get(
      '/v1/connections/:id',
      { preHandler: requireScope('connections:read') },
      async (req, reply) => {
        const id = (req.params as { id: string }).id;
        if (req.auth!.tenantId === DEMO_TENANT_ID) {
          const demoConn = demoStore.getConnection(id);
          if (!demoConn) {
            return reply.code(404).send({ error: { code: 'NOT_FOUND', message: 'Connection not found' } });
          }
          return demoConn;
        }
        const conn = manager.getConnectionDTO(
          req.auth!.tenantId,
          id,
        );
        if (!conn) {
          return reply.code(404).send({ error: { code: 'NOT_FOUND', message: 'Connection not found' } });
        }
        return conn;
      },
    );

    scoped.post(
      '/v1/connections/:id/connect',
      { preHandler: requireScope('connections:write') },
      async (req, reply) => {
        if (req.auth!.tenantId === DEMO_TENANT_ID) {
          return reply.code(403).send({
            error: {
              code: 'DEMO_MODE_READONLY',
              message: 'Live provider pairing is disabled in Demo Mode. See Getting Started to run locally.',
            },
          });
        }
        try {
          return await manager.connect(
            req.auth!.tenantId,
            (req.params as { id: string }).id,
            req.auth!.actor,
          );
        } catch (err) {
          return handleProviderError(reply, err);
        }
      },
    );

    scoped.post(
      '/v1/connections/:id/disconnect',
      { preHandler: requireScope('connections:write') },
      async (req, reply) => {
        try {
          return await manager.disconnect(
            req.auth!.tenantId,
            (req.params as { id: string }).id,
            req.auth!.actor,
          );
        } catch (err) {
          return handleProviderError(reply, err);
        }
      },
    );

    scoped.post(
      '/v1/connections/:id/logout',
      { preHandler: requireScope('connections:write') },
      async (req, reply) => {
        try {
          return await manager.logout(
            req.auth!.tenantId,
            (req.params as { id: string }).id,
            req.auth!.actor,
          );
        } catch (err) {
          return handleProviderError(reply, err);
        }
      },
    );

    scoped.post(
      '/v1/connections/:id/restart',
      { preHandler: requireScope('connections:write') },
      async (req, reply) => {
        try {
          return await manager.restart(
            req.auth!.tenantId,
            (req.params as { id: string }).id,
            req.auth!.actor,
          );
        } catch (err) {
          return handleProviderError(reply, err);
        }
      },
    );

    // ---- Conversations ----
    scoped.get(
      '/v1/conversations',
      { preHandler: requireScope('messages:read') },
      async (req) => {
        const q = req.query as {
          search?: string;
          unreadOnly?: string;
          limit?: string;
          offset?: string;
        };
        if (req.auth!.tenantId === DEMO_TENANT_ID) {
          return {
            data: demoStore.listConversations({
              search: q.search,
              unreadOnly: q.unreadOnly === 'true',
            }),
          };
        }
        const items = repo.listConversations(req.auth!.tenantId, {
          search: q.search,
          unreadOnly: q.unreadOnly === 'true',
          limit: q.limit ? Number(q.limit) : undefined,
          offset: q.offset ? Number(q.offset) : undefined,
        });
        return { data: items };
      },
    );

    scoped.get(
      '/v1/conversations/:id',
      { preHandler: requireScope('messages:read') },
      async (req, reply) => {
        const id = (req.params as { id: string }).id;
        if (req.auth!.tenantId === DEMO_TENANT_ID) {
          const demo = demoStore.getConversation(id);
          if (!demo) {
            return reply.code(404).send({ error: { code: 'NOT_FOUND', message: 'Conversation not found' } });
          }
          return demo;
        }
        const conversation = repo.getConversationById(req.auth!.tenantId, id);
        if (!conversation) {
          return reply.code(404).send({ error: { code: 'NOT_FOUND', message: 'Conversation not found' } });
        }
        const messages = repo.listMessages(req.auth!.tenantId, id);
        return { conversation, messages };
      },
    );

    scoped.post(
      '/v1/conversations/:id/read',
      { preHandler: requireScope('messages:write') },
      async (req, reply) => {
        const id = (req.params as { id: string }).id;
        if (req.auth!.tenantId === DEMO_TENANT_ID) {
          const updated = demoStore.markRead(id);
          if (!updated) {
            return reply.code(404).send({ error: { code: 'NOT_FOUND', message: 'Conversation not found' } });
          }
          return updated;
        }
        const updated = repo.markConversationRead(req.auth!.tenantId, id);
        if (!updated) {
          return reply.code(404).send({ error: { code: 'NOT_FOUND', message: 'Conversation not found' } });
        }
        io.to(req.auth!.tenantId).emit(SOCKET_EVENTS.CONVERSATION_UPDATED, updated);
        return updated;
      },
    );

    // ---- Messages ----
    scoped.post(
      '/v1/messages/send',
      { preHandler: requireScope('messages:write') },
      async (req, reply) => {
        const idemKey =
          typeof req.headers['idempotency-key'] === 'string'
            ? req.headers['idempotency-key'].trim()
            : '';
        if (idemKey) {
          const cached = repo.getIdempotencyResult(req.auth!.tenantId, idemKey);
          if (cached) return reply.code(cached.status).send(cached.body);
        }

        const parsed = SendTextSchema.safeParse(req.body);
        if (!parsed.success) {
          return reply.code(400).send({
            error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message },
          });
        }

        if (req.auth!.tenantId === DEMO_TENANT_ID) {
          const demoResult = demoStore.sendDemoText(parsed.data.conversationId, parsed.data.text);
          if (!demoResult) {
            return reply.code(404).send({ error: { code: 'NOT_FOUND', message: 'Demo conversation not found' } });
          }
          return demoResult;
        }

        try {
          const result = await manager.sendText({
            tenantId: req.auth!.tenantId,
            conversationId: parsed.data.conversationId,
            text: parsed.data.text,
            actor: req.auth!.actor,
          });
          if (idemKey) {
            repo.saveIdempotencyResult(req.auth!.tenantId, idemKey, 200, result);
          }
          return result;
        } catch (err) {
          return handleProviderError(reply, err);
        }
      },
    );

    scoped.post(
      '/v1/messages/start',
      { preHandler: requireScope('messages:write') },
      async (req, reply) => {
        const idemKey =
          typeof req.headers['idempotency-key'] === 'string'
            ? req.headers['idempotency-key'].trim()
            : '';
        if (idemKey) {
          const cached = repo.getIdempotencyResult(req.auth!.tenantId, idemKey);
          if (cached) return reply.code(cached.status).send(cached.body);
        }

        const parsed = StartConversationSchema.safeParse(req.body);
        if (!parsed.success) {
          return reply.code(400).send({
            error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message },
          });
        }

        try {
          const result = await manager.startConversation({
            tenantId: req.auth!.tenantId,
            connectionId: parsed.data.connectionId,
            phoneNumber: parsed.data.phoneNumber,
            text: parsed.data.text,
            actor: req.auth!.actor,
          });
          if (idemKey) {
            repo.saveIdempotencyResult(req.auth!.tenantId, idemKey, 200, result);
          }
          return result;
        } catch (err) {
          return handleProviderError(reply, err);
        }
      },
    );

    scoped.post(
      '/v1/messages/send-media',
      { preHandler: requireScope('messages:write') },
      async (req, reply) => {
        try {
          const data = await req.file({ limits: { fileSize: maxMediaSizeBytes } });
          if (!data) {
            return reply.code(400).send({ error: { code: 'VALIDATION_ERROR', message: 'Missing file' } });
          }

          const fields = data.fields as Record<string, { value?: string } | undefined>;
          const conversationId = fields.conversationId?.value;
          const caption = fields.caption?.value;
          if (!conversationId) {
            return reply.code(400).send({
              error: { code: 'VALIDATION_ERROR', message: 'conversationId is required' },
            });
          }

          const baseMime = data.mimetype.split(';')[0].trim().toLowerCase();
          if (!ALLOWED_MEDIA_MIMES.has(baseMime)) {
            return reply.code(415).send({
              error: { code: 'UNSUPPORTED_MEDIA', message: `Unsupported MIME type: ${baseMime}` },
            });
          }

          const buffer = await data.toBuffer();
          return await manager.sendMedia({
            tenantId: req.auth!.tenantId,
            conversationId,
            buffer,
            mimeType: baseMime,
            fileName: data.filename || 'attachment',
            caption,
            actor: req.auth!.actor,
          });
        } catch (err) {
          return handleProviderError(reply, err);
        }
      },
    );

    // ---- Authorized Media Access ----
    scoped.get(
      '/v1/media/:mediaId',
      { preHandler: requireScope('messages:read') },
      async (req, reply) => {
        const mediaId = (req.params as { mediaId: string }).mediaId;
        const item = repo.getMediaItem(req.auth!.tenantId, mediaId);
        if (!item) {
          return reply.code(404).send({ error: { code: 'NOT_FOUND', message: 'Media not found' } });
        }

        const safeName = path.basename(item.storedFilename);
        const fullPath = path.resolve(mediaStorageDir, safeName);
        const root = path.resolve(mediaStorageDir);
        if (!fullPath.startsWith(root + path.sep) || !fs.existsSync(fullPath)) {
          return reply.code(404).send({ error: { code: 'NOT_FOUND', message: 'Media file missing' } });
        }

        reply.header('Content-Type', item.mimeType);
        reply.header('X-Content-Type-Options', 'nosniff');
        return reply.send(fs.createReadStream(fullPath));
      },
    );

    // ---- Contacts ----
    scoped.get(
      '/v1/contacts',
      { preHandler: requireScope('contacts:read') },
      async (req) => {
        const q = req.query as { search?: string };
        if (req.auth!.tenantId === DEMO_TENANT_ID) {
          return { data: demoStore.listContacts(q.search) };
        }
        return { data: repo.listContacts(req.auth!.tenantId, q.search) };
      },
    );

    scoped.patch(
      '/v1/contacts/:id',
      { preHandler: requireScope('contacts:write') },
      async (req, reply) => {
        const parsed = UpdateContactSchema.safeParse(req.body);
        if (!parsed.success) {
          return reply.code(400).send({
            error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message },
          });
        }
        const id = (req.params as { id: string }).id;
        if (req.auth!.tenantId === DEMO_TENANT_ID) {
          const updatedDemo = demoStore.updateContact(id, {
            ...parsed.data,
            email: parsed.data.email === '' ? null : parsed.data.email,
          });
          if (!updatedDemo) {
            return reply.code(404).send({ error: { code: 'NOT_FOUND', message: 'Contact not found' } });
          }
          return updatedDemo;
        }
        const updated = repo.updateContactCrm(
          req.auth!.tenantId,
          id,
          parsed.data,
        );
        if (!updated) {
          return reply.code(404).send({ error: { code: 'NOT_FOUND', message: 'Contact not found' } });
        }
        io.to(req.auth!.tenantId).emit(SOCKET_EVENTS.CONTACT_UPDATED, updated);
        return updated;
      },
    );

    // ---- Webhooks ----
    scoped.get(
      '/v1/webhooks',
      { preHandler: requireScope('webhooks:manage') },
      async (req) => {
        if (req.auth!.tenantId === DEMO_TENANT_ID) {
          return { data: demoStore.listWebhooks() };
        }
        return { data: repo.listWebhooks(req.auth!.tenantId) };
      },
    );

    scoped.post(
      '/v1/webhooks',
      { preHandler: requireScope('webhooks:manage') },
      async (req, reply) => {
        if (req.auth!.tenantId === DEMO_TENANT_ID) {
          return reply.code(403).send({
            error: { code: 'DEMO_MODE_READONLY', message: 'Webhook configuration is read-only in Demo Mode' },
          });
        }
        const parsed = CreateWebhookSchema.safeParse(req.body);
        if (!parsed.success) {
          return reply.code(400).send({
            error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message },
          });
        }
        const rawSecret = generateWebhookSecret();
        const encrypted = encryptSecret(rawSecret, sessionEncryptionKey);
        const webhook = repo.createWebhook({
          tenantId: req.auth!.tenantId,
          url: parsed.data.url,
          events: parsed.data.events,
          secretEncrypted: encrypted,
          secretPreview: `${rawSecret.slice(0, 10)}••••`,
        });
        repo.addAuditLog({
          tenantId: req.auth!.tenantId,
          actor: req.auth!.actor,
          action: 'webhook.created',
          resourceType: 'webhook',
          resourceId: webhook.id,
        });
        return reply.code(201).send({ webhook, signingSecret: rawSecret });
      },
    );

    scoped.delete(
      '/v1/webhooks/:id',
      { preHandler: requireScope('webhooks:manage') },
      async (req, reply) => {
        if (req.auth!.tenantId === DEMO_TENANT_ID) {
          return reply.code(403).send({
            error: { code: 'DEMO_MODE_READONLY', message: 'Webhook configuration is read-only in Demo Mode' },
          });
        }
        const id = (req.params as { id: string }).id;
        const deleted = repo.deleteWebhook(req.auth!.tenantId, id);
        if (!deleted) {
          return reply.code(404).send({ error: { code: 'NOT_FOUND', message: 'Webhook not found' } });
        }
        return { deleted: true };
      },
    );

    scoped.get(
      '/v1/webhooks/deliveries',
      { preHandler: requireScope('webhooks:manage') },
      async (req) => {
        if (req.auth!.tenantId === DEMO_TENANT_ID) {
          return { data: demoStore.listDeliveries() };
        }
        const q = req.query as { webhookId?: string };
        return { data: repo.listWebhookDeliveries(req.auth!.tenantId, q.webhookId) };
      },
    );

    // ---- API Keys ----
    scoped.get(
      '/v1/api-keys',
      { preHandler: requireScope('keys:manage') },
      async (req) => {
        return { data: repo.listApiKeys(req.auth!.tenantId) };
      },
    );

    scoped.post(
      '/v1/api-keys',
      { preHandler: requireScope('keys:manage') },
      async (req, reply) => {
        const parsed = CreateApiKeySchema.safeParse(req.body);
        if (!parsed.success) {
          return reply.code(400).send({
            error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message },
          });
        }
        const { rawKey, prefix, hash } = generateApiKey();
        const key = repo.createApiKey({
          tenantId: req.auth!.tenantId,
          name: parsed.data.name,
          prefix,
          keyHash: hash,
          scopes: parsed.data.scopes,
        });
        repo.addAuditLog({
          tenantId: req.auth!.tenantId,
          actor: req.auth!.actor,
          action: 'api_key.created',
          resourceType: 'api_key',
          resourceId: key.id,
        });
        return reply.code(201).send({ apiKey: key, secretKey: rawKey });
      },
    );

    scoped.post(
      '/v1/api-keys/:id/revoke',
      { preHandler: requireScope('keys:manage') },
      async (req, reply) => {
        const id = (req.params as { id: string }).id;
        const revoked = repo.revokeApiKey(req.auth!.tenantId, id);
        if (!revoked) {
          return reply.code(404).send({ error: { code: 'NOT_FOUND', message: 'API key not found' } });
        }
        repo.addAuditLog({
          tenantId: req.auth!.tenantId,
          actor: req.auth!.actor,
          action: 'api_key.revoked',
          resourceType: 'api_key',
          resourceId: id,
        });
        return revoked;
      },
    );

    // ---- Diagnostics, Audit, Retention & Export ----
    scoped.get(
      '/v1/diagnostics',
      { preHandler: requireScope('connections:read') },
      async (req) => {
        const tenantId = req.auth!.tenantId;
        if (tenantId === DEMO_TENANT_ID) {
          return demoStore.getDiagnostics(Math.floor((Date.now() - startedAt) / 1000));
        }
        return {
          gatewayHealthy: true,
          databaseHealthy: repo.healthCheck(),
          dbProfile,
          uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
          connections: manager.listConnections(tenantId),
          stats: repo.getStats(tenantId),
          auditLogs: repo.listAuditLogs(tenantId, 100),
        };
      },
    );

    scoped.post(
      '/v1/tenants/retention',
      { preHandler: requireScope('admin') },
      async (req, reply) => {
        const parsed = RetentionPolicySchema.safeParse(req.body);
        if (!parsed.success) {
          return reply.code(400).send({
            error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message },
          });
        }
        const purgedCount = repo.purgeMessagesOlderThan(
          req.auth!.tenantId,
          parsed.data.olderThanDays,
        );
        repo.addAuditLog({
          tenantId: req.auth!.tenantId,
          actor: req.auth!.actor,
          action: 'tenant.retention_applied',
          resourceType: 'tenant',
          resourceId: req.auth!.tenantId,
          metadata: { olderThanDays: parsed.data.olderThanDays, purgedCount },
        });
        return { purgedCount };
      },
    );

    scoped.get(
      '/v1/tenants/export',
      { preHandler: requireScope('admin') },
      async (req) => {
        return repo.exportTenantData(req.auth!.tenantId);
      },
    );
  });
}
