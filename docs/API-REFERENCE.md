# API Reference

Source of truth: [openapi/openapi.yaml](../openapi/openapi.yaml).

## Authentication & Scopes
Pass `Authorization: Bearer <api_key_or_scoped_token>`.
- `connections:read`, `connections:write`
- `messages:read`, `messages:write`
- `contacts:read`, `contacts:write`
- `webhooks:manage`, `keys:manage`, `admin`

## Idempotency
`POST /v1/messages/send` and `POST /v1/messages/start` accept an `Idempotency-Key` header. Repeated requests with the same key and tenant return the cached response without re-sending.

## Error Envelope
```json
{
  "error": {
    "code": "FEATURE_NOT_SUPPORTED",
    "message": "Meta Cloud API adapter is planned and not yet configured.",
    "retryable": false
  }
}
```
