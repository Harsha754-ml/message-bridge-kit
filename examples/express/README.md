# Express Webhook & Send Example
Receives webhooks with `express.raw()` and verifies `X-MBK-Signature` using `verifyWebhookSignature` from `@messagebridge/sdk-js`.
- Required env: `MBK_GATEWAY_URL`, `MBK_API_KEY`, `MBK_WEBHOOK_SECRET`.
- Run: `npx tsx server.ts`
