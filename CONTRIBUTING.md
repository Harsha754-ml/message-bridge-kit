# Contributing to MessageBridge Kit

1. Fork the repository and create a feature branch.
2. Run `npm install`, `npm run typecheck`, `npm run lint`, `npm run test`, and `npm run test:integration` before opening a PR.
3. Keep provider-specific types isolated inside `packages/provider-*` — never import Baileys types into `apps/gateway` or `packages/contracts`.
4. Do not commit `.env`, `storage/`, or any real WhatsApp session credentials.
