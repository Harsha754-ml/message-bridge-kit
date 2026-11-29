# Testing Guide

- `npm run test` — Unit tests for contracts, Baileys AES-256-GCM auth & LID mapping, SDK HMAC verification, and gateway security crypto.
- `npm run test:integration` — Full Fastify `inject()` integration suite verifying tenant isolation, API key scopes/revocation, Meta `501 FEATURE_NOT_SUPPORTED`, and SQLite persistence across reopen.
- `npm run test:e2e` — Playwright responsive UI verification at `1440x900` (desktop), `768x1024` (tablet), and `375x812` (mobile) with screenshots saved to `test-results/screenshots/`.

## Live Baileys Acceptance Run

Requires a real authorized WhatsApp phone and a second test phone:
1. Start `npm run dev`.
2. Open `http://127.0.0.1:3000/connections`, click **Connect**, scan QR via WhatsApp → Linked Devices.
3. Verify incoming message, reply from Inbox, restart gateway, and test media send/receive.
