# Final CI Verification Report — MessageBridge Kit

**Verification Date:** 2026-11-29  
**Base Commit Reviewed:** `e7660ea`

## 1. Root Cause of Previous CI Failure (`46262311985`)
- On a clean checkout (`npm ci`), workspace packages do not have prebuilt `dist/` directories.
- `npm run typecheck` previously ran `tsc -p tsconfig.json --noEmit` on `packages/contracts` and `packages/provider-meta` without emitting `.d.ts` files, causing downstream workspaces (`packages/provider-meta`, `packages/sdk-js`, `packages/react`, `apps/gateway`, `apps/console`) to fail with `TS2307: Cannot find module '@messagebridge/contracts'` (and `@messagebridge/provider-meta`).

## 2. Changes Made
- **Dependency-First Typechecking (`package.json`):** Updated `npm run typecheck` to build `@messagebridge/contracts` and `@messagebridge/provider-meta` before running `--noEmit` across all workspaces.
- **Production Secret Guards (`apps/gateway/src/config.ts`):** Added startup validation when `NODE_ENV=production` so default dev secrets (`SESSION_ENCRYPTION_KEY`, `SCOPED_TOKEN_SECRET`, `BOOTSTRAP_ADMIN_KEY`, `ADAPTER_RPC_SECRET`) are rejected if left unset or unchanged.
- **Adapter Error Message (`apps/gateway/src/services/remoteAdapterProvider.ts`):** Removed stale `npm run dev:baileys` reference from the unreachable-adapter message.
- **Documentation Synchronization:** Removed broken `packages/provider-baileys` link from `README.md`, updated `docs/ARCHITECTURE.md`, `docs/PROJECT-STATUS.md`, `docs/ROADMAP.md`, `docs/FAQ.md`, `docs/PRODUCTION-DEPLOYMENT.md`, `docs/SECURITY-MODEL.md`, and `docs/PUBLIC-RELEASE-REPORT.md` to accurately reflect that Baileys was extracted out-of-repo and is not yet publicly published.

## 3. Clean Verification Results
Executed from a clean `npm ci`:
- `npm run format:check` — **Passed**
- `npm run typecheck` — **Passed** (all 6 workspaces)
- `npm run lint` — **Passed** (0 warnings, 0 errors)
- `npm run test` — **Passed** (3/3 unit tests: `contracts`, `sdk-js`, `gateway`)
- `npm run test:integration` — **Passed** (2/2 integration suites: tenant isolation/scopes/revocation/Meta 501/persistence + Demo Mode isolation/local send/reset)
- `npm run build` — **Passed** (all 6 workspaces + Next.js production build)
- `npm run audit:security` — **Passed** (0 hardcoded private keys/tokens)
- `npm run audit:licenses` — **Passed** (`553` lockfile entries; `0` `GPL-3.0` entries; `14` optional `LGPL-3.0-or-later` Sharp entries disclosed)
- `npm run sbom:generate` — **Passed** (`legal/SBOM.spdx.json`, `552` SPDX packages)
- `npm run test:e2e` — **Passed** (`3 passed (19.7s)`: `desktop`, `tablet`, `mobile` in `e2e/console.spec.ts`)

## 4. `npm audit --json` Findings (3 Unresolved)
All 3 vulnerabilities require SemVer **major** upgrades (`--force` not applied blindly):
1. `next@15.5.29` — **moderate** (direct production dependency in `apps/console`, via `postcss`; fix requires `next@16.4.6` major upgrade).
2. `postcss` — **high** (transitive under `next@15.5.29`; fix requires `next@16.4.6` major upgrade).
3. `zod@3.24.2` — **high** (direct production dependency in `packages/contracts` and `apps/gateway`; fix requires `zod@4.6.7` major upgrade).

## 5. Package Publishing Readiness
- All 6 workspace packages currently keep `"private": true` and are **not** published to npm.
- Publishable Core packages (`@messagebridge/contracts`, `@messagebridge/provider-meta`, `@messagebridge/sdk-js`, `@messagebridge/react`) pass `npm pack --dry-run`.

## 6. Licensing Status & Remaining Blockers
- Core repository is licensed under **`0BSD`** ([LICENSE](../LICENSE)), with `0` `GPL-3.0` dependencies in `package-lock.json`.
- **Remaining Blockers:**
  1. Unresolved major-version advisories in `next@15.5.29` / `postcss` and `zod@3.24.2`.
  2. Qualified legal review of `GPL-3.0` HTTP/RPC process separation before publishing the external Baileys sidecar repository, and `LGPL-3.0-or-later` container notice obligations for optional `sharp` binaries.
  3. Manual live WhatsApp verification (`docs/LIVE-TESTING-CHECKLIST.md`) not yet executed.
