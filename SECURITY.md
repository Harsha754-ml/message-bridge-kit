# Security Policy

## Reporting a Vulnerability

Please report security vulnerabilities privately to **[SECURITY CONTACT PLACEHOLDER — replace before public release]**. Do not open public GitHub issues for suspected security flaws.

## Security Architecture

- API keys are SHA-256 hashed at rest and scoped per tenant.
- Provider session material is encrypted at rest using AES-256-GCM (`SESSION_ENCRYPTION_KEY`).
- Webhook deliveries are signed with HMAC-SHA256 (`X-MBK-Signature`) and include a Unix timestamp (`t=...`) for replay protection.
- Media uploads are restricted by MIME type and size, and served only to the owning tenant via `/v1/media/:mediaId`.
