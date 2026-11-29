# Licensing Decision Record — MessageBridge Kit

**Date:** 2026-11-29  
**Decision:** Apply `0BSD` (BSD Zero-Clause License) to **MessageBridge Kit Core** (`messagebridge-kit`), while isolating the experimental Baileys adapter (`libsignal@6.0.0`, `GPL-3.0`) in an independent repository (`messagebridge-baileys-adapter`).

## 1. Why `0BSD` (Not "No Copyright" or `The Unlicense`)
- Allows commercial use, modification, and redistribution of original MessageBridge Core components without a mandatory attribution/notice-retention requirement.
- Does **not** claim that copyright ownership is relinquished (under Indian copyright law, copyright vests automatically upon creation and formal relinquishment requires a statutory Registrar filing).
- Does **not** relicense any third-party dependency (`MIT`, `Apache-2.0`, `LGPL-3.0-or-later`, `MPL-2.0`, etc.).

## 2. Unresolved Questions Flagged for Qualified Legal Review
1. **GPL-3.0 Process Separation Boundary:** Confirm with qualified counsel that running `messagebridge-baileys-adapter` (`libsignal@6.0.0`, `GPL-3.0`) as a separate OS process communicating with `apps/gateway` (`0BSD`) over `/adapter/v1` HTTP/RPC does not trigger `GPL-3.0` obligations on the Core repository or Core distributions.
2. **LGPL-3.0-or-later Container Compliance:** Confirm notice and library-replacement obligations if prebuilt Docker images of `apps/console` include optional `@img/sharp-libvips-*` binaries.
3. **Provenance Sign-Off:** Confirm contributor/owner rights for every file before publishing `0BSD` releases.
