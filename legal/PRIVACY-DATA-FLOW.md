# Privacy & Data-Flow Checklist

- **Authentication Material:** Baileys credentials & Signal keys are encrypted at rest with AES-256-GCM (`useEncryptedMultiFileAuthState`) under `apps/gateway/storage/auth/<tenantId>/<connectionId>/`.
- **API Keys:** Hashed with SHA-256 at rest; raw keys are returned once on creation and never stored in plaintext.
- **Browser / Console Auth:** Console uses short-lived scoped tokens (`mbk_tok_...`, 15m TTL) minted server-side via `/api/session`; long-lived API keys are never sent to the browser.
- **Audit Logs:** Record connection lifecycle, key creation/revocation, and message send actions **without** logging message bodies, credentials, or tokens.
- **Retention & Export:** Tenants can purge messages older than N days via `POST /v1/tenants/retention` and export tenant data via `GET /v1/tenants/export`.
