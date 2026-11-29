# Baileys Integration Guide (`@whiskeysockets/baileys`)

## Version Selection

- **Selected Package:** `@whiskeysockets/baileys@6.7.24` (pinned exact version in `apps/server/package.json`).
- **npm `latest` tag at build time:** `7.0.0-rc14` (Release Candidate).
- **Why `6.7.24` was chosen:** Per the project version rule, we prefer the latest compatible non-prerelease version for the first working implementation. `6.7.24` is the active `legacy` stable non-prerelease release (published alongside `7.0.0-rc14`), avoids ESM-only/RC churn, and includes `senderLid` / `senderPn` fields on `WAMessageKey` and `chats.phoneNumberShare` for LID-to-PN resolution.

> **Disclaimer:** Baileys is an unofficial WhatsApp Web protocol implementation. WhatsApp can change its protocol at any time, and unofficial automation carries account restriction risks. Use only with an authorized personal WhatsApp account for 1:1 experimentation.

---

## Event Mapping (Baileys → WA CRM LAB)

| Baileys Event | Gateway Action | CRM / Socket.IO Effect |
| --- | --- | --- |
| `creds.update` | Calls `saveCreds()` via `useMultiFileAuthState` | Persists auth keys under `apps/server/storage/auth` |
| `connection.update` | Updates state machine (`INITIALIZING`, `QR_REQUIRED`, `CONNECTING`, `CONNECTED`, `RECONNECTING`, `LOGGED_OUT`, `ERROR`) | Emits `whatsapp:status`, `whatsapp:qr`, `whatsapp:connected`, `whatsapp:disconnected`, `whatsapp:error` |
| `chats.phoneNumberShare` | Links `@lid` and `@s.whatsapp.net` in SQLite `contacts` | Prevents split conversations when WhatsApp shares PN for an LID |
| `contacts.upsert` / `contacts.update` | Upserts contact display name & JIDs | Emits `contact:updated` |
| `messages.upsert` | Filters out groups/broadcasts/newsletters; parses text & downloads media via `downloadMediaMessage` | Inserts into SQLite (`whatsapp_message_id` unique), emits `message:incoming` or `message:outgoing` and `conversation:updated` |
| `messages.update` | Maps `proto.WebMessageInfo.Status` (`PENDING`, `SERVER_ACK`, `DELIVERY_ACK`, `READ`, `PLAYED`, `ERROR`) | Updates `delivery_status` in SQLite, emits `message:updated` |

---

## LID & Phone Number Normalization

1. Incoming 1:1 messages may arrive with `@s.whatsapp.net` or `@lid` in `msg.key.remoteJid`.
2. `parseWAMessage` checks `msg.key.senderPn` and `msg.key.senderLid` to preserve both identifiers.
3. `CrmRepository.findContactByAnyJid` queries both `whatsapp_jid` and `lid_jid` so messages from the same person never split across two CRM contacts.
4. Outgoing messages always use the stored `conversation.whatsappJid`, or verify new recipients via `sock.onWhatsApp(digits)`.
