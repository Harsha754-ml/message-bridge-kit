# Public Release Report — MessageBridge Kit (v0.1.0)

This report strictly separates capabilities into **VERIFIED**, **AUTOMATED-TESTED**, and **NOT-YET-VERIFIED**.

## 1. Final Architecture
- **Core Gateway (`apps/gateway`):** Fastify v5 + Socket.IO, SQLite (`node:sqlite`), tenant isolation, scoped API keys, short-lived tokens, HMAC-SHA256 webhook outbox, authorized media streaming, and isolated in-memory Demo Mode (`ten_demo`). Zero GPL dependencies.
- **Independent Baileys Sidecar (`packages/provider-baileys`):** Out-of-process HTTP/RPC adapter (`/adapter/v1/*` + `/internal/v1/adapter-events`) isolating `@whiskeysockets/baileys@6.7.24` (`libsignal@6.0.0`, `GPL-3.0`).
- **Planned Adapter (`packages/provider-meta`):** Stub returning `501 FEATURE_NOT_SUPPORTED`.
- **SDKs & Console:** `@messagebridge/sdk-js`, `@messagebridge/react`, `apps/console`, `openapi/openapi.yaml`, and 4 integration examples.

## 2. Capability Classification

### AUTOMATED-TESTED
- Provider-neutral contracts & Zod schemas (`packages/contracts`)
- Baileys AES-256-GCM auth payload encryption/decryption & PN/LID message mapping (`packages/provider-baileys`)
- JS SDK HMAC-SHA256 webhook signature & replay verification (`packages/sdk-js`)
- Gateway tenant isolation, API key scopes & revocation, Meta `501 FEATURE_NOT_SUPPORTED`, SQLite persistence across reopen, and Demo Mode isolation/local-send/reset (`apps/gateway`)
- Console responsive layouts (`1440x900`, `768x1024`, `375x812`), Demo Mode navigation, local reply, and reset (`e2e/console.spec.ts`)
- Package tarball structure via `npm pack --dry-run`
- Static secret scan (`audit:security`) and lockfile license scan (`audit:licenses`)

### VERIFIED (Inspected & Build-Validated)
- Workspace TypeScript builds (`npm run build`), typechecks (`npm run typecheck`), ESLint (`npm run lint`), and format check (`npm run format:check`)
- SPDX 2.3 SBOM generation (`legal/SBOM.spdx.json`)
- GitHub workflows, templates, and documentation cross-links

### NOT-YET-VERIFIED
- Live WhatsApp QR pairing, live inbound/outbound messages, live reconnect, and live media round-trip with physical phones (requires manual execution of `docs/LIVE-TESTING-CHECKLIST.md`)
- Live Meta WhatsApp Cloud API integration (`packages/provider-meta` is a planned stub)
- Live PostgreSQL driver (`DB_PROFILE=postgres` is documented as future work)

## 3. Remaining Legal & Release Blockers
1. Move `packages/provider-baileys` to a separate repository (or obtain qualified legal sign-off on sidecar distribution) before committing a root `0BSD` `LICENSE`.
2. Confirm `LGPL-3.0-or-later` notice/relinking obligations for optional `sharp`/`libvips` binaries in `apps/console` container distributions.
3. Execute manual live WhatsApp acceptance checklist (`docs/LIVE-TESTING-CHECKLIST.md`).

## 4. Commands to Run Locally (Windows PowerShell)
```powershell
npm install
Copy-Item .env.example .env
npm run db:init
npm run dev
```
- Console (Demo Mode): `http://127.0.0.1:3000/?demo=1`
- Gateway Health: `http://127.0.0.1:4000/v1/health`
- Baileys Sidecar Health: `http://127.0.0.1:4100/adapter/v1/health`
