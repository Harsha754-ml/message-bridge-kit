import path from 'node:path';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(process.cwd(), '../../.env') });

const gatewayRoot = path.resolve(__dirname, '..');

function resolveStoragePath(envValue: string | undefined, defaultRelative: string): string {
  const target = envValue && envValue.trim().length > 0 ? envValue.trim() : defaultRelative;
  return path.isAbsolute(target) ? target : path.resolve(gatewayRoot, target);
}

const DEV_DEFAULTS = {
  sessionEncryptionKey: 'dev-only-change-me-32-byte-session-key',
  scopedTokenSecret: 'dev-only-change-me-scoped-token-secret',
  bootstrapAdminKey: 'mbk_admin_local_dev_key_change_in_prod',
  adapterRpcSecret: 'dev-only-adapter-rpc-secret',
};

const sessionEncryptionKey =
  process.env.SESSION_ENCRYPTION_KEY || DEV_DEFAULTS.sessionEncryptionKey;
const scopedTokenSecret = process.env.SCOPED_TOKEN_SECRET || DEV_DEFAULTS.scopedTokenSecret;
const bootstrapAdminKey = process.env.BOOTSTRAP_ADMIN_KEY || DEV_DEFAULTS.bootstrapAdminKey;
const adapterRpcSecret = process.env.ADAPTER_RPC_SECRET || DEV_DEFAULTS.adapterRpcSecret;

if (process.env.NODE_ENV === 'production') {
  const insecure: string[] = [];
  if (!process.env.SESSION_ENCRYPTION_KEY || sessionEncryptionKey === DEV_DEFAULTS.sessionEncryptionKey) {
    insecure.push('SESSION_ENCRYPTION_KEY');
  }
  if (!process.env.SCOPED_TOKEN_SECRET || scopedTokenSecret === DEV_DEFAULTS.scopedTokenSecret) {
    insecure.push('SCOPED_TOKEN_SECRET');
  }
  if (!process.env.BOOTSTRAP_ADMIN_KEY || bootstrapAdminKey === DEV_DEFAULTS.bootstrapAdminKey) {
    insecure.push('BOOTSTRAP_ADMIN_KEY');
  }
  if (!process.env.ADAPTER_RPC_SECRET || adapterRpcSecret === DEV_DEFAULTS.adapterRpcSecret) {
    insecure.push('ADAPTER_RPC_SECRET');
  }
  if (insecure.length > 0) {
    throw new Error(
      `Refusing to start in production with missing or default secrets: ${insecure.join(', ')}`,
    );
  }
}

const dbProfile = process.env.DB_PROFILE || 'sqlite';
if (dbProfile !== 'sqlite') {
  throw new Error(`Unsupported DB_PROFILE "${dbProfile}". Use sqlite.`);
}

export const config = {
  host: process.env.GATEWAY_HOST || '127.0.0.1',
  port: Number(process.env.GATEWAY_PORT || 4000),
  consoleOrigin: process.env.CONSOLE_ORIGIN || 'http://127.0.0.1:3000',
  dbProfile: 'sqlite' as const,
  sqliteDbPath:
    process.env.SQLITE_DB_PATH === ':memory:'
      ? ':memory:'
      : resolveStoragePath(process.env.SQLITE_DB_PATH, './storage/db/messagebridge.sqlite'),
  authStorageDir: resolveStoragePath(process.env.AUTH_STORAGE_DIR, './storage/auth'),
  mediaStorageDir: resolveStoragePath(process.env.MEDIA_STORAGE_DIR, './storage/media'),
  maxMediaSizeBytes: Number(process.env.MAX_MEDIA_SIZE_MB || 16) * 1024 * 1024,
  sessionEncryptionKey,
  scopedTokenSecret,
  bootstrapAdminKey,
  webhookTimeoutMs: Number(process.env.WEBHOOK_TIMEOUT_MS || 10000),
  webhookMaxAttempts: Number(process.env.WEBHOOK_MAX_ATTEMPTS || 5),
  baileysAdapterUrl: process.env.BAILEYS_ADAPTER_URL || 'http://127.0.0.1:4100',
  adapterRpcSecret,
  logLevel: process.env.LOG_LEVEL || 'info',
};
