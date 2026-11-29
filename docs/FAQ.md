# FAQ

- **Is MessageBridge Kit affiliated with WhatsApp or Meta?** No.
- **Does Meta Cloud API work right now?** No; `packages/provider-meta` is a planned stub returning `501 FEATURE_NOT_SUPPORTED`.
- **Does PostgreSQL work right now?** No; SQLite (`node:sqlite`) is the wired and tested profile.
- **Why is Baileys not in this Core repository?** Historically `packages/provider-baileys` lived in the monorepo, but it was extracted into an independent HTTP/RPC sidecar to keep `libsignal@6.0.0` (`GPL-3.0`) out of the `0BSD` Core dependency tree. (The external adapter repository is not yet publicly published.)
