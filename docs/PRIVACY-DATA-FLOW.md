# Privacy & Data Flow

- **Stored Data:** Contacts (`external_id`, `alternate_external_id`, optional phone/CRM fields), conversations, messages, media files (`storage/media`), webhook delivery metadata, and sanitized audit logs.
- **Retention:** Apply retention deletion via `POST /v1/tenants/retention` (`{ "olderThanDays": 90 }`).
- **Export:** Export tenant metadata and conversations via `GET /v1/tenants/export`.
- **Disclaimer:** This documentation describes technical data flows and is not jurisdiction-specific legal advice.
