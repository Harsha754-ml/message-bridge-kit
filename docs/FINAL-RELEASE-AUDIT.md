# Final Release Audit — MessageBridge Kit

**Audit Date:** 2026-11-29  
**Auditor Role:** Release & Security Engineering Audit

## 1. Implemented Functionality
- `packages/contracts`: Provider-neutral `MessagingProvider` interface, `ProviderCapabilities`, `ProviderError`, `EventEnvelope` (`schemaVersion: "1"`), `API_KEY_SCOPES`, `WEBHOOK_EVENT_TYPES`, and Zod validation schemas.
- `apps/gateway`: Fastify v5 + Socket.IO server, SQLite (`node:sqlite`) multi-tenant storage, SHA-256 hashed scoped API keys, short-lived `mbk_tok_...` scoped tokens, `Idempotency-Key` support, HMAC-SHA256 webhook outbox with exponential backoff + jitter + dead-lettering, authorized `/v1/media/:mediaId` streaming, audit logs, retention/export controls, and isolated in-memory Demo Mode (`ten_demo`).
- `packages/provider-baileys`: Experimental `@whiskeysockets/baileys@6.7.24` adapter with AES-256-GCM encrypted auth state (`useEncryptedMultiFileAuthState`), 1:1 message filtering, and PN/LID mapping.
- `packages/provider-meta`: Planned stub returning `501 FEATURE_NOT_SUPPORTED`.
- `packages/sdk-js` & `packages/react`: Typed server-side client + HMAC verifier, and React `useMessageBridge` hook using short-lived scoped tokens.
- `apps/console`: Responsive Next.js 15 reference console (`/`, `/inbox`, `/contacts`, `/connections`, `/connections/[id]`, `/api-keys`, `/webhooks`, `/settings`) with Demo Mode support and monochrome SVG brand kit.
- `examples/`: Next.js server token route, Express webhook/send server, FastAPI webhook verifier, static-proxy server.

## 2. Incomplete Functionality
- **Meta Cloud API (`packages/provider-meta`):** Planned stub only (`501 FEATURE_NOT_SUPPORTED`).
- **PostgreSQL Profile (`DB_PROFILE=postgres`):** Documented in `.env.example` and `docs/PRODUCTION-DEPLOYMENT.md`, not wired to a live PostgreSQL driver.
- **Live WhatsApp Verification:** QR pairing, real inbound/outbound messages, reconnect, and media round-trip have not been manually executed with physical phones.

## 3. Architectural / Release Issues Identified Before Decoupling
- **Static Baileys Coupling in `apps/gateway`:** `apps/gateway/package.json` listed `@messagebridge/provider-baileys` in `dependencies` and `gatewayManager.ts` statically imported `BaileysProvider`, pulling `libsignal@6.0.0` (`GPL-3.0`) into the core gateway build/runtime tree. *(Addressed in Phase 4B by converting `provider-baileys` into an independent HTTP/RPC sidecar adapter).*
- **Console UX Feedback:** Copy/save/reset actions lacked a unified toast notification system. *(Addressed in Phase 3).*
- **Redundant Workspace Artifacts:** `test-results/screenshots` from an earlier E2E run is gitignored; canonical screenshots live in `docs/assets/`.

## 4. Security Posture Summary
- No `.env`, SQLite DBs, auth directories, or media files are tracked in Git.
- Browser bundle never receives `BOOTSTRAP_ADMIN_KEY` or long-lived API keys (server-side `/api/session` and `/api/demo-session` mint short-lived `mbk_tok_...` tokens).
- `audit:security` found 0 hardcoded private keys or tokens.

## 5. Licensing Blockers
- `libsignal@6.0.0` (`GPL-3.0`) via `@whiskeysockets/baileys@6.7.24`.
- `@img/sharp-libvips-*` / `@img/sharp-*` (`LGPL-3.0-or-later`) as optional platform-specific binaries under `next@15.5.29` and peer of `@whiskeysockets/baileys@6.7.24`.
- Root `LICENSE` intentionally withheld pending qualified legal review of sidecar separation, LGPL container notices, and author provenance.
