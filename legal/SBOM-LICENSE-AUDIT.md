# SBOM & Open-Source Licensing Audit

**Audit Date:** 2026-11-29  
**Core Lockfile:** `package-lock.json` (`553` lockfile entries; `552` SPDX packages in `legal/SBOM.spdx.json`)  
**Core Repository License:** `0BSD` ([LICENSE](../LICENSE))

## 1. Core Repository (`messagebridge-kit`) Findings
- **`GPL-3.0` (`libsignal@6.0.0`):** **0 entries** in Core (`package-lock.json`). Removed from Core by extracting `provider-baileys` into the independent `messagebridge-baileys-adapter` repository communicating over `/adapter/v1` HTTP/RPC.
- **`LGPL-3.0-or-later` (`@img/sharp-libvips-*`, `@img/sharp-*`):** **14 optional entries** introduced by `next@15.5.29` → `sharp@0.35.6` in `apps/console`. Disclosed in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
- **Permissive & Weak Copyleft:** `MIT`, `Apache-2.0`, `BSD-3-Clause`, `BSD-2-Clause`, `ISC`, `MPL-2.0`, `BlueOak-1.0.0`, `0BSD`, `Python-2.0`, `CC0-1.0`, `CC-BY-4.0`.

## 2. Independent Baileys Sidecar (`messagebridge-baileys-adapter`)
- Maintained in a separate repository with its own `package-lock.json` (`128` packages).
- Contains `@whiskeysockets/baileys@6.7.24` (`MIT`) → `libsignal@6.0.0` (`GPL-3.0`, required).
- Not licensed under `0BSD` or `MIT`; marked **pending qualified legal review** in `NOTICE.md`.
