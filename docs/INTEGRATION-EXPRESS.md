# Express Integration

Use `express.raw({ type: 'application/json' })` on your webhook route so `verifyWebhookSignature` checks the exact raw bytes. See [examples/express/server.ts](../examples/express/server.ts).
