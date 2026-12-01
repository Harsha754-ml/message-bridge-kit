<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/brand/logo-wordmark-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="assets/brand/logo-wordmark-light.svg" />
    <img src="assets/brand/logo-wordmark-light.svg" alt="MessageBridge Kit" height="64" />
  </picture>
</p>

<p align="center">
  <strong>One API. Multiple messaging providers. Any frontend.</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/node-%3E%3D22.13.0-0f172a?style=flat-square" alt="Node.js >= 22.13" />
  <img src="https://img.shields.io/badge/status-experimental-b45309?style=flat-square" alt="Experimental" />
  <img src="https://img.shields.io/badge/core%20license-0BSD-0f172a?style=flat-square" alt="Core License: 0BSD" />
</p>

---

**MessageBridge Kit** is a self-hosted, provider-neutral messaging gateway with a versioned `/v1` REST API, OpenAPI 3.1 contract, HMAC-SHA256 signed webhooks, workspace JavaScript/TypeScript SDK and React hooks (`private: true`, not yet published to npm), and a responsive reference console. It includes an isolated, synthetic in-memory **Demo Mode** (not a real messaging connection) so you can evaluate the UI and API flows without connecting a live account.

> **Provider & Package Availability Notice:** MessageBridge Kit is **not** affiliated with, endorsed by, or sponsored by WhatsApp LLC or Meta Platforms, Inc.
> - **External Baileys adapter:** The experimental WhatsApp Web adapter (`@whiskeysockets/baileys`) was extracted from this Core repository into an external HTTP/RPC sidecar (`messagebridge-baileys-adapter`), which is **not yet publicly available**. Unofficial WhatsApp Web protocols can break on upstream updates and carry account-restriction risks.
> - **Meta Cloud API (`packages/provider-meta`):** Currently a planned stub returning `501 FEATURE_NOT_SUPPORTED`.
> - **Workspace packages:** All `@messagebridge/*` packages currently have `"private": true` and are **not** published to npm. External applications should integrate over the `/v1` REST API ([openapi/openapi.yaml](openapi/openapi.yaml)).
> - **Acceptable use:** Do not use this project for spam, scraping, or unsolicited bulk messaging.

---

## Architecture

<p align="center">
  <img src="docs/assets/architecture.svg" alt="MessageBridge Kit Architecture" width="760" />
</p>

<p align="center">
  <img src="docs/assets/data-flow.svg" alt="MessageBridge Kit Data Flow" width="760" />
</p>

## What It Is / What It Is Not

- **What it is:** A multi-tenant, self-hosted messaging gateway (`apps/gateway`) with an OpenAPI-first `/v1` REST boundary, durable webhook outbox, scoped API keys, short-lived browser tokens, and a reference console (`apps/console`).
- **What it is not:** An official WhatsApp Business API proxy (`packages/provider-meta` is currently a planned `501 FEATURE_NOT_SUPPORTED` stub), a bulk-campaign/spam tool, or a production-wired PostgreSQL cluster (SQLite via `node:sqlite` is the currently wired and tested profile).

---

## Feature Matrix

| Capability | Status | Details |
| --- | --- | --- |
| Provider-neutral contracts & Zod schemas | `Implemented and automated-tested` | [packages/contracts](packages/contracts/src/index.ts) |
| Versioned `/v1` REST API & OpenAPI 3.1 | `Implemented and automated-tested` | [openapi/openapi.yaml](openapi/openapi.yaml) |
| Tenant isolation, SHA-256 API keys, short-lived tokens | `Implemented and automated-tested` | [apps/gateway/src/security](apps/gateway/src/security/crypto.ts) |
| HMAC-SHA256 webhooks, backoff & dead-lettering | `Implemented and automated-tested` | [webhookWorker.ts](apps/gateway/src/services/webhookWorker.ts) |
| Interactive Demo Mode (`ten_demo`, in-memory) | `Implemented and automated-tested` | [demoStore.ts](apps/gateway/src/demo/demoStore.ts) (synthetic data, not a real connection) |
| Baileys HTTP/RPC adapter client | `Implemented and automated-tested` | [remoteAdapterProvider.ts](apps/gateway/src/services/remoteAdapterProvider.ts) (external adapter not yet published) |
| Baileys live QR pairing, messaging, media | `Implemented but requires live/manual verification` | See [docs/LIVE-TESTING-CHECKLIST.md](docs/LIVE-TESTING-CHECKLIST.md) |
| Baileys protocol compatibility | `Experimental / provider-dependent` | Unofficial WhatsApp Web protocol |
| Meta WhatsApp Cloud API adapter | `Planned / not implemented` | Returns `501 FEATURE_NOT_SUPPORTED` |
| PostgreSQL production driver | `Planned / not implemented` | SQLite is the tested profile |
| Bulk messaging / scraping / evasion | `Unsupported` | Explicitly out of scope |

---

## Quick Start (Windows PowerShell)

```powershell
npm install
Copy-Item .env.example .env
npm run db:init
npm run dev
```

- **Reference Console:** `http://127.0.0.1:3000` (append `?demo=1` or click **Try Demo Mode** in the sidebar to explore with synthetic demo data)
- **Gateway API:** `http://127.0.0.1:4000` (`GET /v1/health`)

---

# Integrate MessageBridge Kit with Your AI Coding Agent

You can integrate MessageBridge Kit into **any existing software project**—without migrating frameworks or rewriting your architecture—by letting your AI coding agent inspect your repository and implement the integration directly against the [OpenAPI 3.1 specification](openapi/openapi.yaml).

### Supported AI Coding Agents

Works with any repository-aware coding agent, including:

- **Claude Code**
- **Cursor**
- **OpenAI Codex**
- **GitHub Copilot**
- **OpenCode**
- **Windsurf**
- Other CLI or IDE coding agents

### How It Works (3 Steps)

1. **Prepare your target project** (open your existing Next.js, React, Vue, Angular, Svelte, Express, NestJS, FastAPI, Django, Flask, Laravel, Spring Boot, ASP.NET, Flutter, React Native, Electron, Tauri, or plain HTML/JS repository).
2. **Copy the universal master prompt** from the collapsible section below.
3. **Paste it into your AI coding agent** from the root of your existing project, review its implementation plan, and verify the generated integration and tests.

### What the Agent Will Do, Need, and Integrate

- **What it will do:** Inspect your language, framework, auth, database, UI conventions, and testing setup; propose a non-invasive plan; build a clean API client using your existing HTTP stack (or a published SDK only when actually available on npm); wire backend, webhook, and frontend layers; add mocked automated tests; and document configuration.
- **What it needs:** Access to your existing repository, plus `MESSAGEBRIDGE_BASE_URL`, `MESSAGEBRIDGE_API_KEY`, and `MESSAGEBRIDGE_WEBHOOK_SECRET` (if absent, it will scaffold the integration cleanly and document the missing variables without faking a live connection).
- **What it can integrate:** Gateway health/readiness (`GET /v1/health`), connection listing/lifecycle (`/v1/connections`), conversation listing/search/unread filtering (`/v1/conversations`), text & media messaging (`/v1/messages/send`, `/v1/messages/start`, `/v1/messages/send-media`), contact management (`/v1/contacts`), HMAC-SHA256 webhook verification (`X-MBK-Signature`), and short-lived scoped browser tokens (`POST /v1/tokens/scoped`).
- **Security & Provider Reminders:**
  - Never hardcode, log, or commit API keys, and never expose long-lived `mbk_live_...` keys in browser, mobile, or static frontend code.
  - Always verify `X-MBK-Signature` against the **exact raw request body** using constant-time comparison and a timestamp tolerance window.
  - Respect current provider availability: `packages/provider-meta` is a planned `501 FEATURE_NOT_SUPPORTED` stub, the external Baileys adapter is not yet publicly published, and Demo Mode (`ten_demo`) is synthetic in-memory data only.

**Copy this prompt and paste it into your AI coding agent from the root of your existing project.**

<details>
<summary>Click to expand — Universal Project Integration Prompt (works with any language or framework)</summary>

````text
MESSAGEBRIDGE KIT — UNIVERSAL PROJECT INTEGRATION AGENT

You are a senior full-stack software engineer and integration architect.

Your task is to integrate MessageBridge Kit into the existing application in the current working directory.

MessageBridge Kit is a self-hosted, provider-neutral messaging gateway.

It provides:

- Versioned REST API (/v1).
- Messaging connection management.
- Conversation management.
- Message sending (text, start conversation, and media where supported).
- Contact management.
- Media operations.
- HMAC-SHA256 signed webhooks (X-MBK-Signature).
- Scoped authentication (long-lived API keys mbk_live_... and short-lived scoped browser tokens mbk_tok_...).
- Tenant isolation.
- Idempotency support (Idempotency-Key header).
- JavaScript/TypeScript SDK and optional React integration where distributable packages are actually available.

Official source repository:

https://github.com/Harsha754-ml/message-bridge-kit

OpenAPI specification:

https://github.com/Harsha754-ml/message-bridge-kit/blob/main/openapi/openapi.yaml

IMPORTANT: Treat the current OpenAPI specification and official documentation as the technical source of truth. Do not invent endpoints, SDK methods, configuration variables, or provider capabilities.

### PHASE 1 — UNDERSTAND THE EXISTING PROJECT

Before writing any code:

1. Inspect the complete project structure.
2. Identify the programming language and framework.
3. Identify frontend and backend architecture.
4. Identify the existing authentication mechanism.
5. Identify database technology and data models.
6. Inspect API routes and existing integrations.
7. Identify existing UI components, layouts, styling conventions, and design system.
8. Identify the current testing framework.
9. Inspect environment variable conventions.
10. Identify deployment architecture.

Do not overwrite existing functionality.

Do not replace the application's existing architecture just to integrate MessageBridge Kit.

Adapt to the target stack rather than forcing Node.js or React:
- Python (Django, Flask, FastAPI): use the project's existing HTTP client (e.g., httpx/requests) and service/router conventions.
- PHP / Laravel: use the project's existing HTTP client (e.g., Laravel Http / Guzzle) and service container patterns.
- Java / Spring Boot / ASP.NET: use the project's existing HTTP client, configuration binding, and dependency injection conventions.
- Flutter / React Native / mobile apps: route privileged gateway operations and API keys through a secure backend; never embed long-lived API keys in mobile binaries.
- React / Vue / Angular / Svelte / Next.js / Nuxt: use server-side API routes/proxies or short-lived scoped browser tokens (POST /v1/tokens/scoped) rather than exposing API keys in client code.
- Plain HTML/CSS/JavaScript or static sites: document clearly that a secure backend or serverless proxy is required for privileged operations and webhook verification.

Produce a concise implementation plan based on the discovered architecture.

### PHASE 2 — DETERMINE MESSAGEBRIDGE CONFIGURATION

Use environment configuration for:

MESSAGEBRIDGE_BASE_URL
MESSAGEBRIDGE_API_KEY
MESSAGEBRIDGE_WEBHOOK_SECRET (when webhooks are configured)

Use the project's existing environment-variable naming conventions where appropriate (for example, .env.example, settings modules, or typed config schemas).

Requirements:

- Never hardcode credentials.
- Never commit real API keys.
- Never expose long-lived API keys in frontend code.
- Never print secrets in application logs.
- Do not put secrets into client-side environment variables (such as NEXT_PUBLIC_*, VITE_*, or REACT_APP_*).
- Validate configuration at startup or service initialization.
- Provide safe missing-configuration errors.

If the gateway URL or credentials are unavailable, implement the integration structure and document the missing configuration. Do not pretend the service is connected.

Do not automatically deploy another gateway or create accounts without authorization.

### PHASE 3 — BUILD THE MESSAGEBRIDGE CLIENT

First determine whether official npm packages are actually published and usable.

Do not assume that packages marked private=true in the MessageBridge Kit monorepo can be installed from npm. (Currently, @messagebridge/contracts, @messagebridge/sdk-js, and @messagebridge/react have private=true and are not published to npm.)

If a supported SDK is actually published and appropriate for the project:

- Use the official SDK.
- Follow its actual exported methods.
- Pin a compatible version.

Otherwise:

- Build a lightweight HTTP client using the project's existing HTTP library.
- Follow openapi/openapi.yaml (/v1/health, /v1/tokens/scoped, /v1/connections, /v1/conversations, /v1/messages/*, /v1/media/{mediaId}, /v1/contacts, /v1/webhooks).
- Centralize authentication (Authorization: Bearer <token>), error handling (ErrorResponse), timeouts, and request configuration.
- Keep the integration separate from UI components.

Do not copy the entire MessageBridge source repository into the user's application.

Integrate through the documented API boundary.

### PHASE 4 — IMPLEMENT RELEVANT FUNCTIONALITY

Adapt the implementation to the existing project.

Where appropriate, implement:

1. Gateway health and connection status (GET /v1/health).
2. Messaging connection listing and details (GET /v1/connections, GET /v1/connections/{id}).
3. Connection creation and connection lifecycle operations (POST /v1/connections, /connect, /disconnect, /logout, /restart).
4. Conversation listing (GET /v1/conversations).
5. Conversation search and unread filtering (search, unreadOnly, limit, offset).
6. Conversation details and message history (GET /v1/conversations/{id}, POST /v1/conversations/{id}/read).
7. Sending text messages and starting conversations (POST /v1/messages/send, POST /v1/messages/start with Idempotency-Key).
8. Sending/downloading media where supported (POST /v1/messages/send-media, GET /v1/media/{mediaId}).
9. Contact listing and contact updates (GET /v1/contacts, PATCH /v1/contacts/{id}).
10. Webhook event processing (EventEnvelope schemaVersion "1": connection.updated, connection.qr, message.received, message.sent, message.status, contact.updated).
11. Message delivery status updates.
12. Error states and safe retry handling.

Use the actual capabilities reported by the selected provider.

Do not assume every provider supports every operation.

Check provider capabilities before showing or enabling functionality.

Do not fake QR pairing, delivery receipts, media support, or other provider capabilities.

### PHASE 5 — FRONTEND INTEGRATION

Inspect the application's existing interface before implementing UI.

Add only the components appropriate to the application.

Possible features:

- Messaging inbox.
- Conversation sidebar.
- Conversation search.
- Unread indicators.
- Message history.
- Message composer.
- Media attachment controls (only when mediaSend capability is true).
- Connection status indicator.
- QR pairing interface (only when qrPairing capability is true).
- Contact information panel.
- Loading states.
- Empty states.
- Error states.
- Responsive layouts.

Reuse the existing design system.

Do not redesign unrelated application pages.

Do not introduce unnecessary dependencies.

The UI should work on desktop, tablet, and mobile.

For browser authentication, never expose long-lived gateway API keys.

Prefer server-side API operations or short-lived scoped browser tokens minted via POST /v1/tokens/scoped.

### PHASE 6 — BACKEND AND WEBHOOK INTEGRATION

Implement backend operations using the existing backend conventions.

For incoming events:

- Register webhook endpoints when required (POST /v1/webhooks).
- Verify X-MBK-Signature (t=<unix_seconds>,v1=<hex_hmac_sha256> over "${t}.${rawBody}") against the exact raw request body.
- Reject invalid or stale signatures (e.g., outside +/-300 seconds).
- Use constant-time signature comparison (such as crypto.timingSafeEqual or hmac.compare_digest).
- Handle duplicate events safely.
- Implement idempotent event processing using event id.
- Acknowledge valid webhook requests promptly (2xx).
- Move longer processing into background jobs where appropriate.
- Log sanitized event metadata (never log secrets or raw credentials).

Never trust unsigned webhook payloads.

Do not assume webhook events arrive exactly once or in chronological order.

### PHASE 7 — SECURITY AND RELIABILITY

Apply:

- Server-side credential storage.
- Least-privilege API scopes.
- Tenant isolation.
- Input validation.
- Output validation where appropriate.
- Request timeouts.
- Safe retry policies.
- Idempotency-Key headers for supported send/start operations.
- Rate-limit-aware handling.
- Sanitized logs.
- Error boundaries.
- Secure media handling.

Do not retry non-idempotent operations blindly.

Do not send unsolicited bulk messages, scrape contacts, or implement account-restriction evasion.

Respect user consent, provider policies, privacy requirements, and applicable laws.

### PHASE 8 — PROVIDER LIMITATIONS

IMPORTANT:

The Meta Cloud API adapter in MessageBridge Kit is currently a planned stub returning 501 FEATURE_NOT_SUPPORTED.

The external Baileys adapter is not currently publicly published.

Therefore:

- Do not claim that real WhatsApp connectivity is immediately available.
- Do not create fake QR pairing flows.
- Do not claim Meta Cloud API support is implemented.
- Do not substitute synthetic Demo Mode data for live messages without clearly labelling it.
- Do not silently fall back to Demo Mode when real messaging fails.

Check the actual provider status before enabling features.

### PHASE 9 — TESTING

Implement tests appropriate to the existing project.

Test:

- Gateway connectivity.
- Authentication.
- Conversation retrieval.
- Message sending requests.
- API error handling.
- Idempotency.
- Webhook signature verification (valid, invalid, stale timestamp, and raw body checks).
- Duplicate webhook processing.
- Provider capability handling.
- Missing configuration.
- Unauthorized requests.

Use mocked gateway responses for automated tests.

Do not send real messages or connect real accounts during automated tests without explicit authorization.

### PHASE 10 — DOCUMENTATION AND DELIVERY

Update the existing project's documentation.

Document:

- Required environment variables.
- Gateway setup.
- Authentication.
- API integration.
- Webhook configuration.
- Available features.
- Provider limitations.
- Local development instructions.
- Production deployment requirements.

Update environment examples without adding real credentials.

### FINAL REPORT

After implementation, provide:

1. Detected framework and architecture.
2. Integration architecture.
3. Files created.
4. Files modified.
5. Features implemented.
6. Dependencies added.
7. Environment variables required.
8. Database changes, if any.
9. Tests executed and their actual results.
10. Remaining blockers.
11. Provider limitations.
12. Steps required to activate the integration.

Do not claim completion for untested functionality.

Do not rewrite the application unnecessarily.

Do not stop after creating a plan. Implement the integration wherever the available configuration and project requirements allow.

If a genuinely critical external dependency is missing, complete all possible work and clearly report what is blocked.
````

</details>

- **Technical Source of Truth:** [OpenAPI 3.1 Spec](openapi/openapi.yaml) · [API Reference](docs/API-REFERENCE.md) · [Webhooks](docs/WEBHOOKS.md) · [Providers](docs/PROVIDERS.md) · [Configuration](docs/CONFIGURATION.md) · [Security Model](docs/SECURITY-MODEL.md)

---

## 60-Second SDK & Webhook Examples

> **Note:** `@messagebridge/sdk-js` and `@messagebridge/react` currently have `"private": true` in this monorepo and are **not** published to npm yet. Use them inside this workspace, or integrate from external applications via the `/v1` REST API in [openapi/openapi.yaml](openapi/openapi.yaml).

### Server-Side TypeScript SDK

```ts
import { MessageBridgeClient } from '@messagebridge/sdk-js';

const client = new MessageBridgeClient({
  baseUrl: 'http://127.0.0.1:4000',
  apiKey: process.env.MBK_API_KEY!,
});

const conversations = await client.listConversations({ unreadOnly: true });
if (conversations[0]) {
  await client.sendText(conversations[0].id, 'Hello from MessageBridge Kit!', 'req-001');
}
```

### Webhook Signature Verification (Express)

```ts
import express from 'express';
import { verifyWebhookSignature } from '@messagebridge/sdk-js';

const app = express();
app.post('/webhooks/messagebridge', express.raw({ type: 'application/json' }), (req, res) => {
  const valid = verifyWebhookSignature({
    rawBody: req.body as Buffer,
    signatureHeader: req.header('X-MBK-Signature') || '',
    secret: process.env.MBK_WEBHOOK_SECRET!,
  });
  if (!valid) return res.status(401).end();
  return res.status(200).json({ received: true });
});
```

### React Integration (Short-Lived Scoped Token)

```tsx
import { useMessageBridge, MessageBridgeStatusPill } from '@messagebridge/react';

export function InboxStatus({ scopedToken }: { scopedToken: string }) {
  const { conversations, connected } = useMessageBridge({
    gatewayUrl: 'http://127.0.0.1:4000',
    scopedToken,
  });
  return (
    <div>
      <MessageBridgeStatusPill connected={connected} />
      <span>{conversations.length} conversations</span>
    </div>
  );
}
```

---

## Console Showcase (Demo Mode Screenshots)

| Desktop Inbox (Demo Mode) | Mobile Overview (Demo Mode) |
| --- | --- |
| ![Desktop Inbox](docs/assets/console-desktop-inbox.png) | ![Mobile Overview](docs/assets/console-mobile-overview.png) |

---

## Documentation

- [Getting Started](docs/GETTING-STARTED.md) · [Configuration](docs/CONFIGURATION.md) · [Architecture](docs/ARCHITECTURE.md)
- [API Reference](docs/API-REFERENCE.md) · [Webhooks](docs/WEBHOOKS.md) · [OpenAPI Spec](openapi/openapi.yaml)
- [Providers](docs/PROVIDERS.md) · [Adding a Provider](docs/ADDING-A-PROVIDER.md) · [Live Testing Checklist](docs/LIVE-TESTING-CHECKLIST.md)
- [JS SDK](docs/SDK-JAVASCRIPT.md) · [React SDK](docs/SDK-REACT.md) · [Examples](examples/)
- [Security Model](docs/SECURITY-MODEL.md) · [Privacy & Data Flow](docs/PRIVACY-DATA-FLOW.md) · [Troubleshooting](docs/TROUBLESHOOTING.md)
- [Project Status](docs/PROJECT-STATUS.md) · [Roadmap](docs/ROADMAP.md) · [FAQ](docs/FAQ.md)

## Licensing & Legal Notices

Original MessageBridge Kit Core components in this repository are licensed under **`0BSD`** ([LICENSE](LICENSE)) — allowing commercial use, modification, and redistribution without mandatory attribution. Third-party dependencies retain their upstream licenses (including optional `LGPL-3.0-or-later` Sharp binaries in `apps/console`). The experimental Baileys sidecar (`libsignal@6.0.0`, `GPL-3.0`) is maintained in a separate repository (`messagebridge-baileys-adapter`). See [LICENSING.md](LICENSING.md), [docs/LICENSING-DECISION.md](docs/LICENSING-DECISION.md), [legal/SBOM-LICENSE-AUDIT.md](legal/SBOM-LICENSE-AUDIT.md), and [legal/THIRD-PARTY-NOTICES.md](legal/THIRD-PARTY-NOTICES.md).
