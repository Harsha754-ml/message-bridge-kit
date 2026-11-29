# Architecture

- **Framework Choice:** Fastify v5 + Socket.IO for low-overhead long-running gateway execution.
- **Database Strategy:** Synchronous `node:sqlite` (`DatabaseSync`) with WAL mode for zero-dependency local development (`DB_PROFILE=sqlite`). Production deployments should target PostgreSQL (`DB_PROFILE=postgres`, `DATABASE_URL`) using the same tenant-scoped relational schema.
- **Provider Isolation:** `apps/gateway` only imports `MessagingProvider` from `@messagebridge/contracts` and instantiates adapters via `GatewayManager`. Baileys types never leak into core gateway or contracts.
- **Session Encryption at Rest:** `packages/provider-baileys` uses `useEncryptedMultiFileAuthState` (AES-256-GCM + `BufferJSON`) keyed by `SESSION_ENCRYPTION_KEY`.
- **Browser Security:** `apps/console` never receives `BOOTSTRAP_ADMIN_KEY` or long-lived API keys; `/api/session` mints short-lived 15-minute `mbk_tok_...` scoped tokens server-side.
