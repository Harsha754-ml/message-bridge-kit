# Project Status — MessageBridge Kit

**Baseline Audit Date:** 2026-11-29  
**Branch:** `main` (local)

## Verified Baseline Commands

- `npm run format:check` — Passed
- `npm run typecheck` — Passed (all 7 workspaces)
- `npm run lint` — Passed (0 warnings, 0 errors)
- `npm run test` — Passed (5/5 unit tests: `contracts`, `provider-baileys`, `sdk-js`, `gateway`)
- `npm run test:integration` — Passed (1/1 integration suite: tenant isolation, scopes, revocation, Meta 501, SQLite persistence)
- `npm run audit:security` — Passed (0 hardcoded private keys/tokens)
- `npm run audit:licenses` — Core lockfile (`553` entries) has **0** `GPL-3.0` (`libsignal`) entries after extracting Baileys into an external sidecar; 14 optional `LGPL-3.0-or-later` `@img/sharp-*` entries remain disclosed.

## Capability Matrix

| Capability | Status | Notes |
| --- | --- | --- |
| Provider-neutral contracts & Zod schemas | Implemented and automated-tested | `packages/contracts` |
| Versioned `/v1` REST API & OpenAPI 3.1 | Implemented and automated-tested | `apps/gateway`, `openapi/openapi.yaml` |
| Tenant-scoped SQLite storage (`node:sqlite`) | Implemented and automated-tested | Local dev profile |
| Scoped API keys (SHA-256) & short-lived tokens | Implemented and automated-tested | `apps/gateway/src/security` |
| HMAC-SHA256 webhooks, backoff & dead-letter | Implemented and automated-tested | `webhookWorker.ts` + SDK verifier |
| Authorized media upload/download & limits | Implemented and automated-tested | Tenant-scoped `/v1/media/:mediaId` |
| Baileys HTTP/RPC adapter client (`RemoteAdapterProvider`) | Implemented and automated-tested | External Baileys adapter extracted out of Core (not yet publicly published) |
| Baileys live QR pairing, messaging, media | Implemented but requires live/manual verification | Not run without physical test phones |
| Baileys protocol stability | Experimental / provider-dependent | Unofficial WhatsApp Web protocol |
| Meta WhatsApp Cloud API adapter | Planned / not implemented | Returns `501 FEATURE_NOT_SUPPORTED` |
| PostgreSQL production driver | Planned / not implemented | SQLite is the wired/tested profile |
| Bulk messaging / scraping / evasion | Unsupported | Explicitly out of scope |
