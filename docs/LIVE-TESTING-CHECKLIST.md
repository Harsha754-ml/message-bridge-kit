# Live WhatsApp Testing Checklist (Manual)

**Status:** Not yet run (requires physical test phone + second authorized account).

| Step | Action | Expected Outcome | Status |
| --- | --- | --- | --- |
| 1 | Start `npm run dev`, open `/connections`, click **Connect** | Real dynamic QR code appears (`QR_REQUIRED`) | Not run |
| 2 | Scan QR with WhatsApp → Linked Devices | Status transitions to `CONNECTED`, phone/JID shown | Not run |
| 3 | Send text from second phone | Message appears in `/inbox` and persists in SQLite | Not run |
| 4 | Reply from `/inbox` | Second phone receives reply | Not run |
| 5 | Restart `npm run dev` | Encrypted session restores automatically | Not run |
| 6 | Send/receive image & document | Media downloads, previews, and sends | Not run |
