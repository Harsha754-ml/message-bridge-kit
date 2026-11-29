# MessageBridge Kit

A self-hosted, provider-neutral messaging gateway with versioned `/v1` REST + JSON APIs, OpenAPI specification, HMAC-SHA256 signed webhooks, server-side TypeScript SDK, optional React hooks, and a responsive reference console.

> **Legal & Release Notice:** A root `LICENSE` file is intentionally withheld pending legal review of `@whiskeysockets/baileys`'s transitive `libsignal` (`GPL-3.0`) dependency. See [legal/SBOM-LICENSE-AUDIT.md](legal/SBOM-LICENSE-AUDIT.md) and [legal/WHATSAPP-NOTICE.md](legal/WHATSAPP-NOTICE.md).

## Workspace Structure

- `apps/gateway`: Long-running Fastify + Socket.IO API server, tenant-scoped SQLite (dev profile), AES-256-GCM session encryption, durable webhook outbox worker.
- `apps/console`: Responsive Next.js reference console (`/`, `/inbox`, `/contacts`, `/connections`, `/connections/[id]`, `/api-keys`, `/webhooks`, `/settings`).
- `packages/contracts`: Provider-neutral Zod schemas, `MessagingProvider` interface, `EventEnvelope`, `ProviderError`.
- `packages/provider-baileys`: Isolated experimental `@whiskeysockets/baileys@6.7.24` adapter.
- `packages/provider-meta`: Planned Meta WhatsApp Cloud API adapter (`FEATURE_NOT_SUPPORTED` until configured).
- `packages/sdk-js`: Server-side TypeScript SDK + constant-time webhook signature verifier.
- `packages/react`: Optional React hooks (`useMessageBridge`) using short-lived scoped tokens.
- `openapi/openapi.yaml`: Source-of-truth OpenAPI 3.1.0 specification.
- `examples/`: `nextjs-server`, `express`, `fastapi`, `static-proxy`.

## Quick Start (Windows PowerShell)

```powershell
npm install
Copy-Item .env.example .env
npm run db:init
npm run dev
```

- **Console:** `http://127.0.0.1:3000`
- **Gateway:** `http://127.0.0.1:4000` (health: `GET /v1/health`)

## Scripts

- `npm run dev` — Start Gateway + Console
- `npm run build` — Build all packages and apps
- `npm run typecheck` — TypeScript check across all workspaces
- `npm run lint` — ESLint on `apps/console`
- `npm run format:check` — Repository format check
- `npm run test` — Unit tests (`contracts`, `provider-baileys`, `sdk-js`, `gateway`)
- `npm run test:integration` — Gateway multi-tenant, scope, revocation, and DB persistence tests
- `npm run test:e2e` — Playwright responsive UI tests (desktop, tablet, mobile)
- `npm run audit:licenses` — Lockfile SBOM & copyleft license scan
- `npm run audit:security` — Static secret scan
