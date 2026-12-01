import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { config } from '../../src/config';
import { buildGatewayServer } from '../../src/main';
import { createDatabase } from '../../src/database/db';
import { GatewayRepository } from '../../src/database/repositories';

test('gateway integration: tenant isolation, API key scopes/revocation, Meta 501, and restart persistence', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mbk-int-'));
  config.sqliteDbPath = path.join(tmpDir, 'test.sqlite');
  config.authStorageDir = path.join(tmpDir, 'auth');
  config.mediaStorageDir = path.join(tmpDir, 'media');
  const adminKey = config.bootstrapAdminKey;

  const { app, db, repo, io, webhookWorker } = await buildGatewayServer();

  // 1. Health check
  const health = await app.inject({ method: 'GET', url: '/v1/health' });
  assert.equal(health.statusCode, 200);
  assert.equal(health.json().ok, true);

  // 2. Unauthorized without token
  const unauth = await app.inject({ method: 'GET', url: '/v1/conversations' });
  assert.equal(unauth.statusCode, 401);

  // 3. Create two separate tenants and verify cross-tenant isolation
  repo.ensureTenant('ten_alpha');
  repo.ensureTenant('ten_beta');

  const alphaKeyRes = await app.inject({
    method: 'POST',
    url: '/v1/api-keys',
    headers: { Authorization: `Bearer ${adminKey}`, 'X-Tenant-Id': 'ten_alpha' },
    payload: { name: 'Alpha Key', scopes: ['connections:read', 'connections:write', 'messages:read', 'messages:write'] },
  });
  assert.equal(alphaKeyRes.statusCode, 201);
  const alphaSecret = alphaKeyRes.json().secretKey as string;
  const alphaKeyId = alphaKeyRes.json().apiKey.id as string;

  const betaKeyRes = await app.inject({
    method: 'POST',
    url: '/v1/api-keys',
    headers: { Authorization: `Bearer ${adminKey}`, 'X-Tenant-Id': 'ten_beta' },
    payload: { name: 'Beta Key', scopes: ['connections:read', 'messages:read'] },
  });
  const betaSecret = betaKeyRes.json().secretKey as string;

  // Alpha creates a connection + contact + conversation
  const alphaConnRes = await app.inject({
    method: 'POST',
    url: '/v1/connections',
    headers: { Authorization: `Bearer ${alphaSecret}` },
    payload: { providerId: 'baileys', label: 'Alpha WA' },
  });
  assert.equal(alphaConnRes.statusCode, 201);
  const alphaConnId = alphaConnRes.json().id as string;

  // Beta cannot access Alpha's connection
  const crossTenantConn = await app.inject({
    method: 'GET',
    url: `/v1/connections/${alphaConnId}`,
    headers: { Authorization: `Bearer ${betaSecret}` },
  });
  assert.equal(crossTenantConn.statusCode, 404);

  // Beta lacks messages:write scope -> 403
  const scopeDenied = await app.inject({
    method: 'POST',
    url: '/v1/messages/send',
    headers: { Authorization: `Bearer ${betaSecret}` },
    payload: { conversationId: 'cnv_none', text: 'hello' },
  });
  assert.equal(scopeDenied.statusCode, 403);

  // Meta planned provider returns 501 FEATURE_NOT_SUPPORTED
  const metaConnRes = await app.inject({
    method: 'POST',
    url: '/v1/connections',
    headers: { Authorization: `Bearer ${alphaSecret}` },
    payload: { providerId: 'meta-cloud', label: 'Meta Planned' },
  });
  const metaConnId = metaConnRes.json().id as string;
  const metaConnect = await app.inject({
    method: 'POST',
    url: `/v1/connections/${metaConnId}/connect`,
    headers: { Authorization: `Bearer ${alphaSecret}` },
  });
  assert.equal(metaConnect.statusCode, 501);
  assert.equal(metaConnect.json().error.code, 'FEATURE_NOT_SUPPORTED');

  // Revoke Alpha key -> immediate 401
  const revokeRes = await app.inject({
    method: 'POST',
    url: `/v1/api-keys/${alphaKeyId}/revoke`,
    headers: { Authorization: `Bearer ${adminKey}`, 'X-Tenant-Id': 'ten_alpha' },
  });
  assert.equal(revokeRes.statusCode, 200);

  const afterRevoke = await app.inject({
    method: 'GET',
    url: '/v1/connections',
    headers: { Authorization: `Bearer ${alphaSecret}` },
  });
  assert.equal(afterRevoke.statusCode, 401);

  // Cleanup & verify persistence across DB reopen
  webhookWorker.stop();
  io.close();
  await app.close();
  db.close();

  const db2 = createDatabase(path.join(tmpDir, 'test.sqlite'));
  const repo2 = new GatewayRepository(db2);
  const persisted = repo2.listConnections('ten_alpha');
  assert.equal(persisted.length, 2);
  db2.close();

  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('gateway integration: demo mode isolation, local-only send, and reset', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mbk-demo-'));
  config.sqliteDbPath = path.join(tmpDir, 'demo.sqlite');
  config.authStorageDir = path.join(tmpDir, 'auth');
  config.mediaStorageDir = path.join(tmpDir, 'media');
  const adminKey = config.bootstrapAdminKey;

  const { app, db, repo, io, webhookWorker } = await buildGatewayServer();

  // Mint a scoped token for ten_demo
  const tokRes = await app.inject({
    method: 'POST',
    url: '/v1/tokens/scoped',
    headers: { Authorization: `Bearer ${adminKey}`, 'X-Tenant-Id': 'ten_demo' },
    payload: { scopes: ['connections:read', 'connections:write', 'messages:read', 'messages:write', 'webhooks:manage'], ttlSeconds: 300 },
  });
  assert.equal(tokRes.statusCode, 200);
  const demoToken = tokRes.json().token as string;

  // Demo token cannot access real ten_default connection
  const crossReal = await app.inject({
    method: 'GET',
    url: '/v1/connections/con_default_baileys',
    headers: { Authorization: `Bearer ${demoToken}` },
  });
  assert.equal(crossReal.statusCode, 404);

  // Demo connect is blocked (403 DEMO_MODE_READONLY)
  const demoConnect = await app.inject({
    method: 'POST',
    url: '/v1/connections/con_demo_sandbox/connect',
    headers: { Authorization: `Bearer ${demoToken}` },
  });
  assert.equal(demoConnect.statusCode, 403);
  assert.equal(demoConnect.json().error.code, 'DEMO_MODE_READONLY');

  const registration = await app.inject({
    method: 'POST',
    url: '/v1/webhooks',
    headers: { Authorization: `Bearer ${demoToken}` },
    payload: { url: 'https://example.com/webhook', events: ['message.sent'] },
  });
  assert.equal(registration.statusCode, 403);
  assert.equal(registration.json().error.code, 'DEMO_MODE_READONLY');
  assert.deepEqual(repo.listWebhooks('ten_demo'), []);

  // Demo send works in-memory and resets cleanly
  const sendRes = await app.inject({
    method: 'POST',
    url: '/v1/messages/send',
    headers: { Authorization: `Bearer ${demoToken}` },
    payload: { conversationId: 'cnv_demo_1', text: 'Demo reply test' },
  });
  assert.equal(sendRes.statusCode, 200);
  assert.equal(sendRes.json().message.content, 'Demo reply test');

  const resetRes = await app.inject({
    method: 'POST',
    url: '/v1/demo/reset',
    headers: { Authorization: `Bearer ${demoToken}` },
  });
  assert.equal(resetRes.statusCode, 200);

  const afterReset = await app.inject({
    method: 'GET',
    url: '/v1/conversations/cnv_demo_1',
    headers: { Authorization: `Bearer ${demoToken}` },
  });
  assert.equal(afterReset.json().messages.length, 3);

  webhookWorker.stop();
  io.close();
  await app.close();
  db.close();
  fs.rmSync(tmpDir, { recursive: true, force: true });
});
