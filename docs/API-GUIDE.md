# API & Webhook Guide

See [openapi/openapi.yaml](../openapi/openapi.yaml) for the complete `/v1` OpenAPI 3.1.0 contract.

## Authentication

Pass a scoped API key (`mbk_live_...`) or short-lived scoped token (`mbk_tok_...`) in `Authorization: Bearer <token>`.

## Webhook Signature Verification (cURL & Raw Body)

Every webhook delivery includes:
- `X-MBK-Signature: t=<unix_seconds>,v1=<hex_hmac_sha256>`
- `X-MBK-Timestamp: <unix_seconds>`
- `X-MBK-Delivery-Id: del_...`

Verify `HMAC_SHA256(secret, "${t}.${rawBody}")` in constant time (`crypto.timingSafeEqual`) and reject timestamps outside your tolerance window (default 300s). See `examples/express/server.ts` and `examples/fastapi/main.py`.
