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
  <img src="https://img.shields.io/badge/node-%3E%3D20.0.0-0f172a?style=flat-square" alt="Node.js >= 20" />
  <img src="https://img.shields.io/badge/status-experimental-b45309?style=flat-square" alt="Experimental" />
  <img src="https://img.shields.io/badge/core%20license-0BSD-0f172a?style=flat-square" alt="Core License: 0BSD" />
</p>

---

**MessageBridge Kit** is a self-hosted, provider-neutral messaging gateway with a versioned `/v1` REST API, OpenAPI 3.1 contract, HMAC-SHA256 signed webhooks, JavaScript/TypeScript SDK, optional React hooks, and a responsive reference console. It includes an experimental WhatsApp Web adapter (`@whiskeysockets/baileys@6.7.24`) and an isolated in-memory **Demo Mode** so you can evaluate the full product without connecting a real account.

> **Experimental Provider & Non-Affiliation Notice:** MessageBridge Kit is **not** affiliated with, endorsed by, or sponsored by WhatsApp LLC or Meta Platforms, Inc. `@messagebridge/provider-baileys` uses `@whiskeysockets/baileys@6.7.24`, an unofficial WhatsApp Web protocol implementation that can break when WhatsApp updates its protocol and carries account-restriction risks. Do not use this project for spam, scraping, or unsolicited bulk messaging.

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
| Interactive Demo Mode (`ten_demo`, in-memory) | `Implemented and automated-tested` | [demoStore.ts](apps/gateway/src/demo/demoStore.ts) |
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

## 60-Second SDK & Webhook Examples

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
