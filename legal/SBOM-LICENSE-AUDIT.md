# SBOM & Open-Source Licensing Audit

**Audit Date:** 2026-11-29  
**Lockfile:** `package-lock.json` (`596` `node_modules/*` entries; `604` total lockfile entries)  
**Baileys Version:** `@whiskeysockets/baileys@6.7.24` (npm `legacy` tag; `7.0.0-rc14` is `latest` RC)  
**Baileys Integrity:** `sha512-Ljq7si+gsNIE9d5dP69E99TTQp+BxxPgitWvmZMXExGc1Ctr0SCDLFZmxRLUDC5HB0/Itw5uk+HJeBONrLP99Q==`  
**Root `LICENSE`:** Intentionally omitted pending legal resolution.

---

## 1. Exact Copyleft Dependency Paths

### A. `libsignal@6.0.0` (`GPL-3.0`) — **Required, Non-Optional**
```text
apps/gateway (@messagebridge/gateway@0.1.0)
 └─▶ packages/provider-baileys (@messagebridge/provider-baileys@0.1.0)
      └─▶ @whiskeysockets/baileys@6.7.24 (MIT)
           └─▶ libsignal@6.0.0 (GPL-3.0, git+https://github.com/whiskeysockets/libsignal-node)
```
- **Optional?** No (`optional: false`).
- **Dev-only?** No (`dev: false`).
- **Platform-specific?** No (`os: null`, `cpu: null`).

### B. `@img/sharp-libvips-*` & `@img/sharp-*` (`LGPL-3.0-or-later`) — **Optional, Mostly Platform-Specific**
```text
Path 1: apps/console (@messagebridge/console@0.1.0)
 └─▶ next@15.5.29 (MIT)
      └─▶ sharp@0.35.6 (Apache-2.0, optional)
           ├─▶ @img/sharp-libvips-<os>-<cpu>@1.3.5 (LGPL-3.0-or-later, optional)
           ├─▶ @img/sharp-win32-<cpu>@0.35.6 (Apache-2.0 AND LGPL-3.0-or-later, optional)
           └─▶ @img/sharp-wasm32@0.35.6 (Apache-2.0 AND LGPL-3.0-or-later AND MIT, optional)

Path 2: packages/provider-baileys (@messagebridge/provider-baileys@0.1.0)
 └─▶ @whiskeysockets/baileys@6.7.24 (MIT)
      └─▶ sharp@* (peer dependency)
```

---

## 2. Distribution & Licensing Implications

1. **`GPL-3.0` (`libsignal@6.0.0`)**:
   - `GPL-3.0` is a strong copyleft license.
   - Because `apps/gateway` currently lists `@messagebridge/provider-baileys` as a direct runtime dependency and imports `BaileysProvider` statically in `apps/gateway/src/services/gatewayManager.ts`, any combined distribution (Docker image, bundled binary, or single-package distribution) of `apps/gateway` + `provider-baileys` + `libsignal` triggers `GPL-3.0` obligations for the combined work (source availability under GPL-3.0, license notice, and no additional restrictions).
   - Labeling the entire repository `MIT` while bundling `GPL-3.0` code as a required runtime dependency creates a license contradiction and legal risk for downstream commercial or proprietary adopters.

2. **`LGPL-3.0-or-later` (`@img/sharp-libvips-*`)**:
   - `LGPL-3.0-or-later` is a weak/library copyleft license.
   - Because `sharp` is an optional dependency of `next` (and a peer of `baileys`) and `libvips` is dynamically linked / replaceable in `node_modules`, standard Node.js/Next.js deployments can generally comply by preserving LGPL notices and allowing users to swap/relink `sharp`/`libvips` (or omitting `sharp` where image optimization is not needed). However, bundling static binaries (e.g., single-file executables or locked container layers without relinking guidance) requires qualified legal review.

3. **`MPL-2.0` (13 packages)**:
   - File-level copyleft; compatible with MIT/Apache-2.0 in combined works provided unmodified/modified MPL-2.0 files remain under MPL-2.0.

---

## 3. Can Baileys Be Distributed as an Independently Installed Adapter?

**Yes — technically feasible with a small decoupling refactor:**
- Today, `apps/gateway` already isolates Baileys types behind `MessagingProvider` (`packages/contracts`), **except** for two coupling points:
  1. `apps/gateway/package.json` declares `"@messagebridge/provider-baileys": "*"` in `dependencies`.
  2. `apps/gateway/src/services/gatewayManager.ts` statically imports `BaileysProvider` from `@messagebridge/provider-baileys`.
- **Decoupling path:**
  - Remove `@messagebridge/provider-baileys` from `apps/gateway`'s required `dependencies`.
  - Load adapters dynamically via a plugin registry (e.g., `dynamic import()` of configured adapter packages or out-of-process RPC/HTTP worker).
  - Publish/distribute `@messagebridge/provider-baileys` separately (or in a separate repository/package) with explicit `GPL-3.0` / third-party notices.

---

## 4. Proposed Distribution Models (For Qualified Legal Review)

| Model | Scope | License Compatibility | Pros / Cons |
| --- | --- | --- | --- |
| **Model A: Split Core vs. Experimental Adapter (Recommended)** | Core (`contracts`, `gateway`, `console`, `sdk-js`, `react`, `provider-meta`) under permissive license (e.g., MIT or Apache-2.0); `provider-baileys` distributed separately as an optional external plugin/process under `GPL-3.0`-compatible terms. | **High** — isolates `GPL-3.0` (`libsignal`) out of the core repository/tree. | Best for commercial/OSS adoption of the core gateway; requires removing static dependency in `apps/gateway`. |
| **Model B: Dual/GPL-3.0 Repository** | Keep `provider-baileys` bundled in the monorepo and license the entire combined distribution under `GPL-3.0`. | **High** — `MIT`, `Apache-2.0`, `BSD`, `ISC`, `MPL-2.0`, and `LGPL-3.0-or-later` are all compatible with `GPL-3.0` as the combined work license. | Simple legally, but prevents proprietary/closed-source derivative embedding by commercial users. |
| **Model C: Wait for Upstream Migration** | Keep root `LICENSE` omitted until `@whiskeysockets/baileys` completes its migration away from `libsignal` in a stable non-RC release. | **Pending** | Zero code changes, but blocks public open-source reuse today. |

---

## 5. Items Flagged for Qualified Legal Review

1. **Exact boundary of GPL-3.0 propagation** if `provider-baileys` is loaded dynamically via `import()` vs. run as a separate OS process communicating over REST/JSON.
2. **LGPL-3.0-or-later compliance** for `@img/sharp-libvips-*` when distributing prebuilt Docker images of `apps/console`.
3. **Copyright holder & Contributor License Agreement (CLA) / DCO** wording before adding any root `LICENSE` file.
4. **Trademark & Terms-of-Service risk** of distributing an unofficial WhatsApp Web adapter (`@whiskeysockets/baileys`).
