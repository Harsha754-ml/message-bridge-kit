# Production Deployment

## Supported Profile Today
- **Local / Single-Node SQLite Profile (`DB_PROFILE=sqlite`):** Wired, automated-tested, and suitable for single-node evaluation or controlled self-hosted experimentation behind a reverse proxy (HTTPS/TLS).

## Reference Console Access

The demo session works with a configured bootstrap key. Live sessions are disabled in production by default. To enable them, put the entire console behind an authenticating reverse proxy, restrict direct access to the console server, and set `CONSOLE_TRUST_AUTHENTICATED_PROXY=true` for the console process. Every user admitted by the proxy receives administrative permissions for the default tenant.

## Planned / Future Work
- **PostgreSQL (`DB_PROFILE=postgres`):** Documented in `.env.example` and schema design, **not yet wired** to a live PostgreSQL driver.
- **External Baileys Sidecar:** For licensing hygiene (`GPL-3.0` `libsignal`), run the extracted Baileys adapter as a separate OS process communicating with Core Gateway over `/adapter/v1` HTTP/RPC.
