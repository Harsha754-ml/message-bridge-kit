# Architecture

## Process Boundaries
```text
Core Gateway (apps/gateway, :4000)
     │
     │  HTTP / RPC (/adapter/v1/*  &  /internal/v1/adapter-events)
     ▼
Independent Baileys Sidecar (packages/provider-baileys, :4100)
     │
     ▼
@whiskeysockets/baileys@6.7.24 ──▶ WhatsApp Web
```

- **Core Gateway (`apps/gateway`):** Fastify v5 + Socket.IO server, `node:sqlite` (`DB_PROFILE=sqlite`), SHA-256 scoped API keys, short-lived `mbk_tok_...` browser tokens, durable HMAC-SHA256 webhook outbox, and in-memory Demo Mode (`ten_demo`). Contains **zero** Baileys or GPL dependencies.
- **Baileys Sidecar (`packages/provider-baileys`):** Independent process with its own dependency tree, AES-256-GCM encrypted auth state (`useEncryptedMultiFileAuthState`), and PN/LID normalization.
- **Reference Console (`apps/console`):** Next.js 15 App Router UI authenticating exclusively via server-minted short-lived scoped tokens (`/api/session` and `/api/demo-session`).
