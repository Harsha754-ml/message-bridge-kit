# SBOM & License Audit Findings

**Audit Date:** 2026-11-29  
**Lockfile:** `package-lock.json`  
**Selected Baileys Version:** `@whiskeysockets/baileys@6.7.24` (npm `legacy` tag; `7.0.0-rc14` is `latest` RC)  
**Integrity:** `sha512-Ljq7si+gsNIE9d5dP69E99TTQp+BxxPgitWvmZMXExGc1Ctr0SCDLFZmxRLUDC5HB0/Itw5uk+HJeBONrLP99Q==`

## Critical License Findings

1. **`libsignal` (`GPL-3.0`)**: Pulled transitively by `@whiskeysockets/baileys@6.7.24`. GPL-3.0 is a strong copyleft license.
2. **`@img/sharp-libvips-*` (`LGPL-3.0-or-later`)**: Optional native image optimization binaries in the Next.js/workspace dependency tree.

## Release Blocker Status

- **Root `LICENSE` intentionally withheld.** Per project policy, the repository **must not** be labeled MIT or released under a permissive open-source license until:
  1. A qualified legal review evaluates the distribution model of `@messagebridge/provider-baileys` alongside `libsignal` (`GPL-3.0`), OR
  2. `@whiskeysockets/baileys` migrates away from `libsignal` in a stable non-RC release, or `provider-baileys` is distributed separately from the MIT-compatible core (`contracts`, `gateway`, `sdk-js`, `react`, `console`).
