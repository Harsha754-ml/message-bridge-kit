import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import { verifyWebhookSignature } from '../src/index';

test('sdk-js: verifies valid HMAC-SHA256 webhook signature and rejects replayed/tampered payloads', () => {
  const secret = 'whsec_test_secret_123';
  const rawBody = JSON.stringify({ id: 'evt_1', type: 'message.received' });
  const now = 1700000000;
  const sig = crypto.createHmac('sha256', secret).update(`${now}.${rawBody}`).digest('hex');
  const header = `t=${now},v1=${sig}`;

  assert.equal(
    verifyWebhookSignature({ rawBody, signatureHeader: header, secret, nowSeconds: now + 10 }),
    true,
  );
  assert.equal(
    verifyWebhookSignature({ rawBody, signatureHeader: header, secret, nowSeconds: now + 600 }),
    false,
  );
  assert.equal(
    verifyWebhookSignature({
      rawBody: rawBody + ' ',
      signatureHeader: header,
      secret,
      nowSeconds: now,
    }),
    false,
  );
});
