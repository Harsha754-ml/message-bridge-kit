# Webhooks

## Event Envelope (`schemaVersion: "1"`)
```json
{
  "id": "evt_1234567890abcdef",
  "type": "message.received",
  "schemaVersion": "1",
  "createdAt": "2026-11-29T10:00:00.000Z",
  "tenantId": "ten_default",
  "connectionId": "con_default_baileys",
  "data": {}
}
```

## Signature Verification (`X-MBK-Signature`)
Header format: `t=<unix_seconds>,v1=<hex_hmac_sha256>`.
Compute `HMAC_SHA256(secret, "${t}.${rawBody}")` on the **exact raw request bytes** and compare with `crypto.timingSafeEqual` (Node) or `hmac.compare_digest` (Python). Reject timestamps outside `±300` seconds.

- Node.js / Express example: [examples/express/server.ts](../examples/express/server.ts)
- Python / FastAPI example: [examples/fastapi/main.py](../examples/fastapi/main.py)

## Retries & Dead-Lettering
Failed deliveries retry with exponential backoff (`2s * 2^(attempt-1) + jitter`, capped at `300s`). After `WEBHOOK_MAX_ATTEMPTS` (default `5`), deliveries transition to `dead_letter`.
