# Licensing Map — MessageBridge Kit

**Status:** Root `LICENSE` is intentionally omitted pending legal review and Baileys sidecar separation.  
See [docs/LICENSING-DECISION.md](docs/LICENSING-DECISION.md) and [legal/SBOM-LICENSE-AUDIT.md](legal/SBOM-LICENSE-AUDIT.md).

## Per-Component Licensing Map

| Component / Directory | Proposed / Target License | Current Status | Key Dependencies & Constraints |
| --- | --- | --- | --- |
| `packages/contracts` | `0BSD` (target; no attribution condition) | Pending legal review | `zod` (`MIT`) |
| `packages/sdk-js` | `0BSD` (target) | Pending legal review | `@messagebridge/contracts` |
| `packages/react` | `0BSD` (target) | Pending legal review | `socket.io-client` (`MIT`), `react` (`MIT`) |
| `packages/provider-meta` | `0BSD` (target) | Pending legal review | `@messagebridge/contracts` (planned stub) |
| `apps/console` | `0BSD` (target for original code) | Pending legal review | `next` (`MIT`), optional `sharp` / `@img/sharp-*` (`LGPL-3.0-or-later`) |
| `apps/gateway` | `0BSD` (target once decoupled) | **Blocked / Pending** | Currently depends directly on `@messagebridge/provider-baileys` (`libsignal@6.0.0`, `GPL-3.0`) |
| `packages/provider-baileys` | **Licence pending legal review** | **Blocked (`GPL-3.0`)** | `@whiskeysockets/baileys@6.7.24` (`MIT`) → `libsignal@6.0.0` (`GPL-3.0`) |
| `assets/brand` & `docs/` | `0BSD` (target for original assets/docs) | Pending legal review | Original project assets |

> **Important:** Original MessageBridge core code is intended to be `0BSD`-licensed (no attribution condition) once decoupled and cleared, **never** "copyright-free". Third-party dependencies retain their own upstream licenses (`MIT`, `Apache-2.0`, `BSD`, `ISC`, `MPL-2.0`, `LGPL-3.0-or-later`, `GPL-3.0`). See [legal/THIRD-PARTY-NOTICES.md](legal/THIRD-PARTY-NOTICES.md).
