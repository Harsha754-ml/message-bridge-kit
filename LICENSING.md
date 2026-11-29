# Licensing Map — MessageBridge Kit

**Status:** Root `LICENSE` is intentionally omitted pending legal review of `packages/provider-baileys` distribution and `apps/console` optional `LGPL-3.0-or-later` Sharp binaries.  
See [docs/LICENSING-DECISION.md](docs/LICENSING-DECISION.md) and [legal/SBOM-LICENSE-AUDIT.md](legal/SBOM-LICENSE-AUDIT.md).

## Per-Component Licensing Map

| Component / Directory | Target License | Current Status | Key Dependencies & Constraints |
| --- | --- | --- | --- |
| `packages/contracts` | `0BSD` (no attribution condition) | Ready for legal sign-off | `zod` (`MIT`) |
| `packages/sdk-js` | `0BSD` | Ready for legal sign-off | `@messagebridge/contracts` |
| `packages/react` | `0BSD` | Ready for legal sign-off | `socket.io-client` (`MIT`), `react` (`MIT`) |
| `packages/provider-meta` | `0BSD` | Ready for legal sign-off | `@messagebridge/contracts` (planned stub) |
| `apps/gateway` | `0BSD` | **Decoupled from Baileys/GPL** | Communicates with `provider-baileys` over `/adapter/v1` HTTP/RPC only; zero GPL dependencies |
| `apps/console` | `0BSD` (original code) | Pending LGPL container notice review | `next` (`MIT`), optional `sharp` / `@img/sharp-*` (`LGPL-3.0-or-later`) |
| `packages/provider-baileys` | **Licence pending legal review** | **Isolated HTTP/RPC Sidecar (`GPL-3.0` transitive)** | `@whiskeysockets/baileys@6.7.24` (`MIT`) → `libsignal@6.0.0` (`GPL-3.0`) |
| `assets/brand`, `openapi/`, `docs/` | `0BSD` | Ready for legal sign-off | Original project assets & specs |
