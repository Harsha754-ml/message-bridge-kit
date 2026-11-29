import path from 'node:path';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(process.cwd(), '../../.env') });

const gatewayRoot = path.resolve(__dirname, '..');

function resolveStoragePath(envValue: string | undefined, defaultRelative: string): string {
  const target = envValue && envValue.trim().length > 0 ? envValue.trim() : defaultRelative;
  return path.isAbsolute(target) ? target : path.resolve(gatewayRoot, target);
}

export const config = {
  host: process.env.GATEWAY_HOST || '127.0.0.1',
  port: Number(process.env.GATEWAY_PORT || 4000),
  consoleOrigin: process.env.CONSOLE_ORIGIN || 'http://127.0.0.1:3000',
  dbProfile: (process.env.DB_PROFILE === 'postgres' ? 'postgres' : 'sqlite') as 'sqlite' | 'postgres',
  sqliteDbPath: resolveStoragePath(process.env.SQLITE_DB_PATH, './storage/db/messagebridge.sqlite'),
  authStorageDir: resolveStoragePath(process.env.AUTH_STORAGE_DIR, './storage/auth'),
  mediaStorageDir: resolveStoragePath(process.env.MEDIA_STORAGE_DIR, './storage/media'),
  maxMediaSizeBytes: Number(process.env.MAX_MEDIA_SIZE_MB || 16) * 1024 * 1024,
  sessionEncryptionKey:
    process.env.SESSION_ENCRYPTION_KEY || 'dev-only-change-me-32-byte-session-key',
  scopedTokenSecret:
    process.env.SCOPED_TOKEN_SECRET || 'dev-only-change-me-scoped-token-secret',
  bootstrapAdminKey:
    process.env.BOOTSTRAP_ADMIN_KEY || 'mbk_admin_local_dev_key_change_in_prod',
  webhookTimeoutMs: Number(process.env.WEBHOOK_TIMEOUT_MS || 10000),
  webhookMaxAttempts: Number(process.env.WEBHOOK_MAX_ATTEMPTS || 5),
  baileysAdapterUrl: process.env.BAILEYS_ADAPTER_URL || 'http://127.0.0.1:4100',
  adapterRpcSecret: process.env.ADAPTER_RPC_SECRET || 'dev-only-adapter-rpc-secret',
  logLevel: process.env.LOG_LEVEL || 'info',
};
