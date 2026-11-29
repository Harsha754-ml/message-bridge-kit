# Licensing Map — MessageBridge Kit

**Core Repository License:** `0BSD` (BSD Zero-Clause License) — see [LICENSE](LICENSE).  
**Scope:** Applies **only** to original first-party MessageBridge Kit code, specifications, assets, and documentation in this repository. It does **not** relicense third-party dependencies or the separate `messagebridge-baileys-adapter` repository.

## Per-Component Licence Scope

| Component / Directory | Licence | Status | Third-Party Notes |
| --- | --- | --- | --- |
| `packages/contracts` | `0BSD` | Verified & Active | `zod` (`MIT`) |
| `packages/sdk-js` | `0BSD` | Verified & Active | `@messagebridge/contracts` (`0BSD`) |
| `packages/react` | `0BSD` | Verified & Active | `socket.io-client` (`MIT`), `react` (`MIT`) |
| `packages/provider-meta` | `0BSD` | Verified & Active | `@messagebridge/contracts` (`0BSD`) |
| `apps/gateway` | `0BSD` | Verified & Active | Zero GPL dependencies; communicates with Baileys sidecar over `/adapter/v1` HTTP/RPC |
| `apps/console` | `0BSD` | Verified & Active | `next` (`MIT`); optional `@img/sharp-*` (`LGPL-3.0-or-later`) |
| `openapi/`, `docs/`, `assets/`, `examples/` | `0BSD` | Verified & Active | Original project files |
| `messagebridge-baileys-adapter` *(separate repo)* | **Pending Legal Review** | **Isolated Out-of-Repo** | `@whiskeysockets/baileys@6.7.24` (`MIT`) → `libsignal@6.0.0` (`GPL-3.0`) |

> **Copyright Note:** `0BSD` grants permission to use, copy, modify, and distribute original MessageBridge Kit code for any purpose without mandatory attribution. It does **not** claim that copyright ownership is relinquished. Unresolved questions regarding `GPL-3.0` HTTP/RPC process separation for the external Baileys adapter remain flagged for qualified legal review in [docs/LICENSING-DECISION.md](docs/LICENSING-DECISION.md).
