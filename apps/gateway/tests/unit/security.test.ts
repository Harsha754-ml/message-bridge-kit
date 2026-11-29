import assert from 'node:assert/strict';
import test from 'node:test';
import {
  generateApiKey,
  hashApiKey,
  signScopedToken,
  signWebhookPayload,
  verifyScopedToken,
  verifyWebhookSignature,
} from '../../src/security/crypto';

test('security unit: API key hashing, scoped tokens, and webhook HMAC replay protection', () => {
  const { rawKey, prefix, hash } = generateApiKey();
  assert.ok(rawKey.startsWith('mbk_live_'));
  assert.equal(prefix, rawKey.slice(0, 16));
  assert.equal(hashApiKey(rawKey), hash);

  const secret = 'scoped-secret-123';
  const validTok = signScopedToken(
    {
      sub: 'user_1',
      tenantId: 'ten_a',
      scopes: ['messages:read'],
      exp: Math.floor(Date.now() / 1000) + 60,
    },
    secret,
  );
  const decoded = verifyScopedToken(validTok, secret);
  assert.equal(decoded?.tenantId, 'ten_a');

  const expiredTok = signScopedToken(
    {
      sub: 'user_1',
      tenantId: 'ten_a',
      scopes: ['messages:read'],
      exp: Math.floor(Date.now() / 1000) - 10,
    },
    secret,
  );
  assert.equal(verifyScopedToken(expiredTok, secret), null);

  const whSecret = 'whsec_test';
  const rawBody = '{"id":"evt_1","type":"message.received"}';
  const ts = 1700000000;
  const sigHeader = signWebhookPayload(rawBody, whSecret, ts);
  assert.equal(
    verifyWebhookSignature({ rawBody, signatureHeader: sigHeader, secret: whSecret, nowSeconds: ts + 30 }),
    true,
  );
  assert.equal(
    verifyWebhookSignature({ rawBody, signatureHeader: sigHeader, secret: whSecret, nowSeconds: ts + 600 }),
    false,
  );
});
