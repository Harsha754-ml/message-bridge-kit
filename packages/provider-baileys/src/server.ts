import path from 'node:path';
import dotenv from 'dotenv';
import Fastify from 'fastify';
import { ProviderError, type ProviderEvent } from '@messagebridge/contracts';
import { BaileysProvider } from './index';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(process.cwd(), '../../.env') });

const HOST = process.env.BAILEYS_ADAPTER_HOST || '127.0.0.1';
const PORT = Number(process.env.BAILEYS_ADAPTER_PORT || 4100);
const GATEWAY_URL = (process.env.GATEWAY_INTERNAL_URL || 'http://127.0.0.1:4000').replace(/\/+$/, '');
const RPC_SECRET = process.env.ADAPTER_RPC_SECRET || 'dev-only-adapter-rpc-secret';
const AUTH_BASE_DIR = path.resolve(
  process.env.AUTH_STORAGE_DIR || path.resolve(__dirname, '../storage/auth'),
);
const ENCRYPTION_KEY =
  process.env.SESSION_ENCRYPTION_KEY || 'dev-only-change-me-32-byte-session-key';
const MAX_MEDIA_BYTES = Number(process.env.MAX_MEDIA_SIZE_MB || 16) * 1024 * 1024;

const providers = new Map<string, BaileysProvider>();

function getOrCreate(tenantId: string, connectionId: string): BaileysProvider {
  const key = `${tenantId}:${connectionId}`;
  const existing = providers.get(key);
  if (existing) return existing;

  const provider = new BaileysProvider({
    authDir: path.join(AUTH_BASE_DIR, tenantId, connectionId),
    encryptionKey: ENCRYPTION_KEY,
    maxMediaSizeBytes: MAX_MEDIA_BYTES,
    logLevel: process.env.LOG_LEVEL || 'info',
  });

  provider.setEventHandler(async (event: ProviderEvent) => {
    const serializableEvent =
      event.kind === 'message' && event.message.mediaBuffer
        ? {
            ...event,
            message: {
              ...event.message,
              mediaBufferBase64: event.message.mediaBuffer.toString('base64'),
              mediaBuffer: undefined,
            },
          }
        : event;

    await fetch(`${GATEWAY_URL}/internal/v1/adapter-events`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Adapter-Secret': RPC_SECRET,
      },
      body: JSON.stringify({ tenantId, connectionId, event: serializableEvent }),
    }).catch(() => undefined);
  });

  providers.set(key, provider);
  return provider;
}

export function buildBaileysSidecar() {
  const app = Fastify({ logger: { level: process.env.LOG_LEVEL || 'info' } });

  app.addHook('preHandler', async (req, reply) => {
    if (req.url === '/adapter/v1/health') return;
    if (req.headers['x-adapter-secret'] !== RPC_SECRET) {
      return reply.code(401).send({ error: { code: 'UNAUTHORIZED', message: 'Invalid adapter secret' } });
    }
  });

  app.get('/adapter/v1/health', async () => {
    const sample = new BaileysProvider({
      authDir: path.join(AUTH_BASE_DIR, '_meta'),
      encryptionKey: ENCRYPTION_KEY,
      maxMediaSizeBytes: MAX_MEDIA_BYTES,
    });
    return { ok: true, metadata: sample.metadata, capabilities: sample.capabilities };
  });

  app.get('/adapter/v1/connections/:connectionId/snapshot', async (req) => {
    const { connectionId } = req.params as { connectionId: string };
    const tenantId = String(req.headers['x-tenant-id'] || 'ten_default');
    return getOrCreate(tenantId, connectionId).getSnapshot();
  });

  app.post('/adapter/v1/connections/:connectionId/connect', async (req) => {
    const { connectionId } = req.params as { connectionId: string };
    const tenantId = String(req.headers['x-tenant-id'] || 'ten_default');
    return getOrCreate(tenantId, connectionId).connect();
  });

  app.post('/adapter/v1/connections/:connectionId/disconnect', async (req) => {
    const { connectionId } = req.params as { connectionId: string };
    const tenantId = String(req.headers['x-tenant-id'] || 'ten_default');
    return getOrCreate(tenantId, connectionId).disconnect();
  });

  app.post('/adapter/v1/connections/:connectionId/logout', async (req) => {
    const { connectionId } = req.params as { connectionId: string };
    const tenantId = String(req.headers['x-tenant-id'] || 'ten_default');
    return getOrCreate(tenantId, connectionId).logout();
  });

  app.post('/adapter/v1/connections/:connectionId/restart', async (req) => {
    const { connectionId } = req.params as { connectionId: string };
    const tenantId = String(req.headers['x-tenant-id'] || 'ten_default');
    return getOrCreate(tenantId, connectionId).restart();
  });

  app.post('/adapter/v1/connections/:connectionId/send-text', async (req, reply) => {
    const { connectionId } = req.params as { connectionId: string };
    const tenantId = String(req.headers['x-tenant-id'] || 'ten_default');
    const { targetExternalId, text } = req.body as { targetExternalId: string; text: string };
    try {
      return await getOrCreate(tenantId, connectionId).sendText(targetExternalId, text);
    } catch (err) {
      if (err instanceof ProviderError) {
        return reply.code(err.httpStatus).send({ error: { code: err.code, message: err.message } });
      }
      throw err;
    }
  });

  app.post('/adapter/v1/connections/:connectionId/send-media', async (req, reply) => {
    const { connectionId } = req.params as { connectionId: string };
    const tenantId = String(req.headers['x-tenant-id'] || 'ten_default');
    const body = req.body as {
      targetExternalId: string;
      bufferBase64: string;
      mimeType: string;
      fileName: string;
      caption?: string;
    };
    try {
      return await getOrCreate(tenantId, connectionId).sendMedia({
        targetExternalId: body.targetExternalId,
        buffer: Buffer.from(body.bufferBase64, 'base64'),
        mimeType: body.mimeType,
        fileName: body.fileName,
        caption: body.caption,
      });
    } catch (err) {
      if (err instanceof ProviderError) {
        return reply.code(err.httpStatus).send({ error: { code: err.code, message: err.message } });
      }
      throw err;
    }
  });

  app.post('/adapter/v1/connections/:connectionId/resolve-recipient', async (req, reply) => {
    const { connectionId } = req.params as { connectionId: string };
    const tenantId = String(req.headers['x-tenant-id'] || 'ten_default');
    const { phoneNumber } = req.body as { phoneNumber: string };
    try {
      return await getOrCreate(tenantId, connectionId).resolveRecipient(phoneNumber);
    } catch (err) {
      if (err instanceof ProviderError) {
        return reply.code(err.httpStatus).send({ error: { code: err.code, message: err.message } });
      }
      throw err;
    }
  });

  return app;
}

if (require.main === module) {
  const app = buildBaileysSidecar();
  app.listen({ host: HOST, port: PORT }).then(() => {
    app.log.info(`Baileys HTTP/RPC Sidecar listening at http://${HOST}:${PORT}`);
  });
}
