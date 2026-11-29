# Configuration

All environment variables are documented in `.env.example`.

| Variable | Default | Secret? | Description |
| --- | --- | --- | --- |
| `GATEWAY_HOST` | `127.0.0.1` | No | Bind address for Fastify gateway |
| `GATEWAY_PORT` | `4000` | No | Port for Fastify + Socket.IO gateway |
| `CONSOLE_ORIGIN` | `http://127.0.0.1:3000` | No | Allowed CORS origin for console |
| `DB_PROFILE` | `sqlite` | No | `sqlite` (wired/tested) or `postgres` (future) |
| `SQLITE_DB_PATH` | `./storage/db/messagebridge.sqlite` | No | SQLite database file path |
| `AUTH_STORAGE_DIR` | `./storage/auth` | **Sensitive** | AES-256-GCM encrypted provider session directory |
| `MEDIA_STORAGE_DIR` | `./storage/media` | **Sensitive** | Local media storage directory |
| `MAX_MEDIA_SIZE_MB` | `16` | No | Maximum upload/download media size in MB |
| `SESSION_ENCRYPTION_KEY` | dev default | **Secret** | Key used to derive AES-256-GCM cipher for auth & webhook secrets |
| `SCOPED_TOKEN_SECRET` | dev default | **Secret** | HMAC key for signing short-lived `mbk_tok_...` browser tokens |
| `BOOTSTRAP_ADMIN_KEY` | dev default | **Secret** | Server-only bootstrap admin key (never expose to browser) |
| `WEBHOOK_TIMEOUT_MS` | `10000` | No | HTTP timeout per webhook delivery attempt |
| `WEBHOOK_MAX_ATTEMPTS` | `5` | No | Max attempts before marking `dead_letter` |
| `NEXT_PUBLIC_GATEWAY_URL` | `http://127.0.0.1:4000` | No | Public gateway URL for console |
| `NEXT_PUBLIC_WS_URL` | `http://127.0.0.1:4000` | No | Public Socket.IO URL for console |
