import cors from '@fastify/cors';
import multipart from '@fastify/multipart';
import rateLimit from '@fastify/rate-limit';
import Fastify from 'fastify';
import { Server as SocketIOServer } from 'socket.io';
import { config } from './config';
import { createDatabase } from './database/db';
import { GatewayRepository } from './database/repositories';
import { registerV1Routes } from './routes/v1';
import { verifyScopedToken } from './security/crypto';
import { GatewayManager } from './services/gatewayManager';
import { WebhookOutboxWorker } from './services/webhookWorker';

export async function buildGatewayServer() {
  const startedAt = Date.now();
  const allowedOrigins = Array.from(
    new Set([
      config.consoleOrigin,
      'http://localhost:3000',
      'http://127.0.0.1:3000',
    ]),
  );

  const app = Fastify({
    logger: { level: config.logLevel },
  });

  await app.register(cors, {
    origin: allowedOrigins,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    credentials: true,
  });

  await app.register(rateLimit, {
    max: 300,
    timeWindow: '1 minute',
  });

  await app.register(multipart, {
    limits: { fileSize: config.maxMediaSizeBytes, files: 1 },
  });

  const db = createDatabase(config.sqliteDbPath);
  const repo = new GatewayRepository(db);
  const webhookWorker = new WebhookOutboxWorker(repo, {
    masterSecret: config.sessionEncryptionKey,
    timeoutMs: config.webhookTimeoutMs,
    maxAttempts: config.webhookMaxAttempts,
  });

  const io = new SocketIOServer(app.server, {
    cors: { origin: allowedOrigins, methods: ['GET', 'POST'], credentials: true },
  });

  io.use((socket, next) => {
    const token =
      typeof socket.handshake.auth?.token === 'string' ? socket.handshake.auth.token : '';
    if (token === config.bootstrapAdminKey) {
      socket.data.tenantId = 'ten_default';
      return next();
    }
    const parsed = verifyScopedToken(token, config.scopedTokenSecret);
    if (!parsed) {
      return next(new Error('Unauthorized socket connection'));
    }
    socket.data.tenantId = parsed.tenantId;
    return next();
  });

  io.on('connection', (socket) => {
    const tenantId = socket.data.tenantId as string;
    socket.join(tenantId);
  });

  const manager = new GatewayManager(repo, webhookWorker, io, {
    authStorageDir: config.authStorageDir,
    mediaStorageDir: config.mediaStorageDir,
    maxMediaSizeBytes: config.maxMediaSizeBytes,
    sessionEncryptionKey: config.sessionEncryptionKey,
    baileysAdapterUrl: config.baileysAdapterUrl,
    adapterRpcSecret: config.adapterRpcSecret,
    logLevel: config.logLevel,
  });

  registerV1Routes(app, {
    repo,
    manager,
    io,
    mediaStorageDir: config.mediaStorageDir,
    maxMediaSizeBytes: config.maxMediaSizeBytes,
    sessionEncryptionKey: config.sessionEncryptionKey,
    scopedTokenSecret: config.scopedTokenSecret,
    bootstrapAdminKey: config.bootstrapAdminKey,
    adapterRpcSecret: config.adapterRpcSecret,
    dbProfile: config.dbProfile,
    startedAt,
  });

  return { app, db, repo, manager, webhookWorker, io };
}

async function main() {
  const { app, db, manager, webhookWorker, io } = await buildGatewayServer();

  await app.listen({ host: config.host, port: config.port });
  app.log.info(`MessageBridge Kit Gateway listening at http://${config.host}:${config.port}`);

  webhookWorker.start();
  await manager.initializeAll();

  const shutdown = async () => {
    app.log.info('Shutting down MessageBridge Kit Gateway...');
    webhookWorker.stop();
    await manager.shutdownAll();
    io.close();
    db.close();
    await app.close();
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown());
  process.on('SIGTERM', () => void shutdown());
}

if (require.main === module) {
  main().catch((err) => {
    console.error('Fatal error starting MessageBridge Kit Gateway:', err);
    process.exit(1);
  });
}
