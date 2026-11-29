# Production Deployment

## Supported Profile Today
- **Local / Single-Node SQLite Profile (`DB_PROFILE=sqlite`):** Wired, automated-tested, and suitable for single-node evaluation or controlled self-hosted experimentation behind a reverse proxy (HTTPS/TLS).

## Planned / Future Work
- **PostgreSQL (`DB_PROFILE=postgres`):** Documented in `.env.example` and schema design, **not yet wired** to a live PostgreSQL driver.
- **Baileys Sidecar:** For production licensing hygiene (`GPL-3.0` `libsignal`), run `provider-baileys` in an isolated sidecar process once decoupled.
