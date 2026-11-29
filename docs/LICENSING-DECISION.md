# Licensing Decision Record — MessageBridge Kit

**Date:** 2026-11-29  
**Goal:** Allow developers to use, copy, modify, redistribute, and commercially use original MessageBridge core code **without an attribution/notice-retention condition**, while remaining legally accurate under Indian copyright law and respecting third-party licenses.

---

## 1. Why `0BSD` (Not "No Copyright" or `The Unlicense`)

- In India, copyright in original computer programs vests automatically upon creation; relinquishing copyright requires a formal notice to the Registrar of Copyrights in the prescribed form under the Copyright Act.
- A repository statement claiming "no copyrights exist" is legally inaccurate and cannot erase third-party rights.
- **`0BSD` (BSD Zero Clause License)** is an OSI-approved permissive license whose grant does **not** require downstream users to retain copyright notices or attribute the original author, making it the cleanest technical match for the owner's intent: **"0BSD-licensed; no attribution condition"** (once scope & authority are confirmed).

## 2. Why Root `LICENSE` Is Not Applied Yet

1. **`libsignal@6.0.0` (`GPL-3.0`) coupling:** `apps/gateway` currently lists `@messagebridge/provider-baileys` in `dependencies` and imports it statically. Distributing `apps/gateway` + `provider-baileys` together triggers `GPL-3.0` obligations across the combined work.
2. **Dynamic `import()` is not enough:** Moving `provider-baileys` to a separate **out-of-process sidecar/repository** communicating over a documented HTTP/RPC boundary is strongly preferred over dynamic `import()` inside the same Node.js process.
3. **Optional `sharp` / `libvips` (`LGPL-3.0-or-later`):** Pulled optionally by `next@15.5.29` in `apps/console` and as a peer by `@whiskeysockets/baileys@6.7.24`. Prebuilt container distributions must preserve LGPL notices and relinking/replacement capability.
4. **Author & Provenance Confirmation:** Before applying `0BSD` to the core packages, the repository owner must confirm authority over all original files (no client/employer/school IP conflicts).

## 3. Questions for Qualified Legal Counsel

1. Does running `provider-baileys` (`libsignal@6.0.0`, `GPL-3.0`) as a separate OS process / HTTP sidecar outside the `0BSD` core repository cleanly isolate `GPL-3.0` propagation?
2. What exact notice/relinking language is required when distributing `apps/console` Docker images containing optional `@img/sharp-libvips-*` (`LGPL-3.0-or-later`)?
3. Should formal Indian Copyright Registrar relinquishment be avoided in favor of standard `0BSD` licensing for original core files?
