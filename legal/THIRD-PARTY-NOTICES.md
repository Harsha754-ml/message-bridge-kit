# Third-Party Notices

This document lists third-party open-source dependencies resolved in `package-lock.json` (`553` lockfile entries across MessageBridge Kit Core).

> **Notice:** `0BSD` in [LICENSE](../LICENSE) applies only to original MessageBridge Kit Core files. All third-party dependencies retain their respective upstream licenses.

## Copyleft / Dual-Licensed Disclosures (`LGPL-3.0-or-later`)

- **Introduced by:** `apps/console` → `next@15.5.29` → `sharp@0.35.6` (optional)
- **Packages:**
  - `@img/sharp-libvips-darwin-arm64@1.3.5`, `@img/sharp-libvips-darwin-x64@1.3.5` (`LGPL-3.0-or-later`, optional, `os: darwin`)
  - `@img/sharp-libvips-linux-arm@1.3.5`, `arm64`, `ppc64`, `riscv64`, `s390x`, `x64`, `linuxmusl-arm64`, `linuxmusl-x64` (`LGPL-3.0-or-later`, optional, `os: linux`)
  - `@img/sharp-win32-arm64@0.35.6`, `ia32`, `x64` (`Apache-2.0 AND LGPL-3.0-or-later`, optional, `os: win32`)
  - `@img/sharp-wasm32@0.35.6` (`Apache-2.0 AND LGPL-3.0-or-later AND MIT`, optional, cross-platform)

## External Baileys Sidecar Notice (Separate Repository)

The experimental Baileys adapter (`messagebridge-baileys-adapter`) is distributed separately from this core repository because `@whiskeysockets/baileys@6.7.24` (`MIT`) requires `libsignal@6.0.0` (`GPL-3.0`). See `NOTICE.md` in `messagebridge-baileys-adapter`.

Run `npm run audit:licenses` to re-verify against `package-lock.json`.
