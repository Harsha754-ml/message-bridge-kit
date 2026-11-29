# Security Model

- **API Keys:** Generated as `mbk_live_...`, SHA-256 hashed at rest in `api_keys.key_hash`, shown once on creation, scoped per tenant, and immediately invalidated upon revocation.
- **Short-Lived Browser Tokens:** `apps/console` never receives `BOOTSTRAP_ADMIN_KEY` or long-lived keys. `/api/session` (and `/api/demo-session`) mint 15-minute `mbk_tok_...` HMAC-signed tokens server-side.
- **Tenant Isolation:** Every database query filters by `tenant_id`. Cross-tenant resource lookups return `404` / `403`.
- **Provider Session Encryption:** Historically in-monorepo (`packages/provider-baileys`), now in the extracted external Baileys sidecar, every auth/Signal key file is encrypted at rest with AES-256-GCM (`useEncryptedMultiFileAuthState`).
- **Media Safety:** Upload MIME allowlist, size limit (`MAX_MEDIA_SIZE_MB`), UUID filenames, path-traversal guards, and tenant-scoped `GET /v1/media/:mediaId`.
- **Audit Logs:** Log actions and resource IDs without message bodies, tokens, or credentials.
