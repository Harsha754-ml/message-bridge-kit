import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  BufferJSON,
  initAuthCreds,
  proto,
  type AuthenticationCreds,
  type AuthenticationState,
  type SignalDataTypeMap,
} from '@whiskeysockets/baileys';

function deriveKey(secret: string): Buffer {
  return crypto.createHash('sha256').update(secret).digest();
}

export function encryptJsonPayload(data: unknown, secret: string): string {
  const key = deriveKey(secret);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const plaintext = Buffer.from(JSON.stringify(data, BufferJSON.replacer), 'utf8');
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return JSON.stringify({
    v: 1,
    alg: 'aes-256-gcm',
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    data: ciphertext.toString('base64'),
  });
}

export function decryptJsonPayload<T>(raw: string, secret: string): T {
  const envelope = JSON.parse(raw) as {
    v: number;
    alg: string;
    iv: string;
    tag: string;
    data: string;
  };
  if (envelope.v !== 1 || envelope.alg !== 'aes-256-gcm') {
    throw new Error('Unsupported encrypted auth envelope');
  }
  const key = deriveKey(secret);
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    key,
    Buffer.from(envelope.iv, 'base64'),
  );
  decipher.setAuthTag(Buffer.from(envelope.tag, 'base64'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(envelope.data, 'base64')),
    decipher.final(),
  ]);
  return JSON.parse(decrypted.toString('utf8'), BufferJSON.reviver) as T;
}

function fixFileName(file: string): string {
  return `${file.replace(/\//g, '__').replace(/:/g, '-')}.enc`;
}

export async function useEncryptedMultiFileAuthState(
  folder: string,
  encryptionSecret: string,
): Promise<{
  state: AuthenticationState;
  saveCreds: () => Promise<void>;
}> {
  await fs.mkdir(folder, { recursive: true });

  const writeData = async (data: unknown, file: string): Promise<void> => {
    const filePath = path.join(folder, fixFileName(file));
    const encrypted = encryptJsonPayload(data, encryptionSecret);
    await fs.writeFile(filePath, encrypted, { encoding: 'utf8', mode: 0o600 });
  };

  const readData = async <T>(file: string): Promise<T | null> => {
    const filePath = path.join(folder, fixFileName(file));
    try {
      const raw = await fs.readFile(filePath, 'utf8');
      return decryptJsonPayload<T>(raw, encryptionSecret);
    } catch {
      return null;
    }
  };

  const removeData = async (file: string): Promise<void> => {
    const filePath = path.join(folder, fixFileName(file));
    try {
      await fs.unlink(filePath);
    } catch {
      // ignore missing file
    }
  };

  const creds: AuthenticationCreds = (await readData<AuthenticationCreds>('creds.json')) || initAuthCreds();

  return {
    state: {
      creds,
      keys: {
        get: async (type, ids) => {
          const data: { [id: string]: SignalDataTypeMap[typeof type] } = {};
          await Promise.all(
            ids.map(async (id) => {
              let value = await readData<SignalDataTypeMap[typeof type]>(`${type}-${id}.json`);
              if (type === 'app-state-sync-key' && value) {
                value = proto.Message.AppStateSyncKeyData.fromObject(
                  value as unknown as Record<string, unknown>,
                ) as unknown as SignalDataTypeMap[typeof type];
              }
              if (value) {
                data[id] = value;
              }
            }),
          );
          return data;
        },
        set: async (data) => {
          const tasks: Promise<void>[] = [];
          for (const category of Object.keys(data) as (keyof SignalDataTypeMap)[]) {
            const categoryData = data[category];
            if (!categoryData) continue;
            for (const id of Object.keys(categoryData)) {
              const value = categoryData[id];
              const file = `${category}-${id}.json`;
              tasks.push(value ? writeData(value, file) : removeData(file));
            }
          }
          await Promise.all(tasks);
        },
      },
    },
    saveCreds: async () => {
      await writeData(creds, 'creds.json');
    },
  };
}
