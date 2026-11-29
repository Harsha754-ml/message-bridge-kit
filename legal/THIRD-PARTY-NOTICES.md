# Third-Party Notices

This document lists notable third-party open-source dependencies resolved in `package-lock.json` (`596` `node_modules/*` entries across all workspaces).

> **Notice:** This file is an informational inventory of third-party licenses. It is **not** a project `LICENSE`, and it does not grant or imply a license for MessageBridge Kit itself.

## License Distribution Summary (`package-lock.json`)

| License Expression | Package Count | Notes |
| --- | ---: | --- |
| `MIT` | 466 | Permissive (plus `xmlhttprequest-ssl@2.1.2` via legacy `licenses` field) |
| `Apache-2.0` | 37 | Permissive |
| `BSD-3-Clause` | 21 | Permissive |
| `ISC` | 20 | Permissive |
| `MPL-2.0` | 13 | Weak file-level copyleft |
| `LGPL-3.0-or-later` | 10 | Platform-specific optional `@img/sharp-libvips-*` binaries |
| `Apache-2.0 AND LGPL-3.0-or-later` | 3 | Platform-specific optional `@img/sharp-win32-*` binaries |
| `Apache-2.0 AND LGPL-3.0-or-later AND MIT` | 1 | Optional `@img/sharp-wasm32@0.35.6` |
| `BSD-2-Clause` | 8 | Permissive |
| `BlueOak-1.0.0` | 3 | Permissive |
| `0BSD` | 2 | Permissive |
| `Python-2.0` | 1 | Permissive |
| `CC-BY-4.0` | 1 | Attribution |
| `CC0-1.0` | 1 | Public domain dedication |
| **`GPL-3.0`** | **1** | **`libsignal@6.0.0` (required by `@whiskeysockets/baileys@6.7.24`)** |
| Internal / Legacy metadata | 8 | 7 internal `@messagebridge/*` workspace packages + `xmlhttprequest-ssl@2.1.2` (`MIT`) |

## Copyleft & Dual-Licensed Packages Requiring Attention

### 1. `libsignal@6.0.0` — `GPL-3.0` (Required)
- **Source:** `git+https://github.com/whiskeysockets/libsignal-node`
- **Introduced by:** `@messagebridge/gateway` → `@messagebridge/provider-baileys@0.1.0` → `@whiskeysockets/baileys@6.7.24` → `libsignal@6.0.0`
- **Classification:** Required runtime dependency (`optional: false`, `dev: false`, platform-independent).

### 2. `sharp` Native Binaries — `LGPL-3.0-or-later` (Optional / Platform-Specific)
- **Introduced by:**
  - `@messagebridge/console` → `next@15.5.29` → `sharp@0.35.6` (optional)
  - `@messagebridge/provider-baileys@0.1.0` → `@whiskeysockets/baileys@6.7.24` → `sharp` (peer)
- **Packages:**
  - `@img/sharp-libvips-darwin-arm64@1.3.5`, `@img/sharp-libvips-darwin-x64@1.3.5` (`LGPL-3.0-or-later`, optional, `os: darwin`)
  - `@img/sharp-libvips-linux-arm@1.3.5`, `arm64`, `ppc64`, `riscv64`, `s390x`, `x64`, `linuxmusl-arm64`, `linuxmusl-x64` (`LGPL-3.0-or-later`, optional, `os: linux`)
  - `@img/sharp-win32-arm64@0.35.6`, `ia32`, `x64` (`Apache-2.0 AND LGPL-3.0-or-later`, optional, `os: win32`)
  - `@img/sharp-wasm32@0.35.6` (`Apache-2.0 AND LGPL-3.0-or-later AND MIT`, optional, cross-platform)

Run `npm run audit:licenses` to re-verify against `package-lock.json`.
