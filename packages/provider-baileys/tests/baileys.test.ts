import assert from 'node:assert/strict';
import test from 'node:test';
import { proto } from '@whiskeysockets/baileys';
import {
  decryptJsonPayload,
  encryptJsonPayload,
  extractPhoneFromJid,
  isDirectOneToOneJid,
  mapBaileysStatusToDelivery,
  mapWAMessageToNormalized,
} from '../src/index';

test('provider-baileys: AES-256-GCM session payload encryption & decryption', () => {
  const secret = 'test-encryption-key-32-bytes-long!';
  const original = {
    noiseKey: { private: Buffer.from('abc123'), public: Buffer.from('def456') },
    me: { id: '14155551234@s.whatsapp.net', name: 'Test' },
  };

  const encrypted = encryptJsonPayload(original, secret);
  assert.equal(encrypted.includes('abc123'), false);

  const decrypted = decryptJsonPayload<typeof original>(encrypted, secret);
  assert.equal(decrypted.me.id, '14155551234@s.whatsapp.net');
  assert.equal(Buffer.isBuffer(decrypted.noiseKey.private), true);
  assert.equal(decrypted.noiseKey.private.toString(), 'abc123');
});

test('provider-baileys: normalizes 1:1 messages, resolves LID senderPn, and ignores groups', () => {
  assert.equal(isDirectOneToOneJid('14155551234@s.whatsapp.net'), true);
  assert.equal(isDirectOneToOneJid('99887766@lid'), true);
  assert.equal(isDirectOneToOneJid('12036300000@g.us'), false);
  assert.equal(isDirectOneToOneJid('status@broadcast'), false);
  assert.equal(isDirectOneToOneJid('12345@newsletter'), false);

  assert.equal(extractPhoneFromJid('14155551234@s.whatsapp.net'), '+14155551234');
  assert.equal(extractPhoneFromJid('99887766@lid'), null);

  assert.equal(mapBaileysStatusToDelivery(proto.WebMessageInfo.Status.READ), 'read');
  assert.equal(mapBaileysStatusToDelivery(undefined), 'unknown');

  const normalized = mapWAMessageToNormalized({
    key: {
      remoteJid: '99887766@lid',
      senderPn: '14155551234@s.whatsapp.net',
      id: 'MSG_101',
      fromMe: false,
    },
    messageTimestamp: 1700000000,
    pushName: 'Alice',
    message: { conversation: 'Hello from LID' },
  });

  assert.ok(normalized);
  assert.equal(normalized.conversationExternalId, '14155551234@s.whatsapp.net');
  assert.equal(normalized.alternateExternalId, '99887766@lid');
  assert.equal(normalized.phoneNumber, '+14155551234');
  assert.equal(normalized.content, 'Hello from LID');
});
