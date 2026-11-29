import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CreateApiKeySchema,
  CreateWebhookSchema,
  ProviderError,
  SendTextSchema,
} from '../src/index';

test('contracts: validates schemas and ProviderError', () => {
  const err = new ProviderError('FEATURE_NOT_SUPPORTED', 'Not supported', 501, false);
  assert.equal(err.code, 'FEATURE_NOT_SUPPORTED');
  assert.equal(err.httpStatus, 501);

  assert.equal(SendTextSchema.safeParse({ conversationId: 'conv_1', text: 'Hi' }).success, true);
  assert.equal(SendTextSchema.safeParse({ conversationId: 'conv_1', text: '' }).success, false);

  assert.equal(
    CreateWebhookSchema.safeParse({ url: 'https://example.com/hook', events: ['message.received'] }).success,
    true,
  );
  assert.equal(
    CreateWebhookSchema.safeParse({ url: 'not-a-url', events: ['message.received'] }).success,
    false,
  );

  assert.equal(
    CreateApiKeySchema.safeParse({ name: 'CRM Sync', scopes: ['messages:read', 'messages:write'] }).success,
    true,
  );
});
