# Licensing Decision Record — MessageBridge Kit

**Date:** 2026-11-29  
**Goal:** Enable permissive `0BSD` licensing (no attribution condition) for original MessageBridge core code while respecting all third-party licenses and Indian copyright law.

## 1. Architectural Separation Completed
- `apps/gateway` **no longer depends on or imports** `@messagebridge/provider-baileys`.
- `packages/provider-baileys` now runs as an **independent HTTP/RPC sidecar** (`packages/provider-baileys/src/server.ts`) exposing `/adapter/v1/*` and pushing events to `POST /internal/v1/adapter-events`.
- Core Gateway builds, typechecks, and runs unit/integration tests with **zero `GPL-3.0` dependencies**.

## 2. Why `0BSD` (Not "No Copyright" or `The Unlicense`)
- Under Indian copyright law, copyright in original software vests automatically upon creation, and formal relinquishment requires a prescribed notice to the Registrar of Copyrights.
- `0BSD` is an OSI-approved license that grants full use/modification/commercial rights **without** an attribution or notice-retention condition, without making inaccurate "no copyright exists" claims.

## 3. Remaining Items Flagged for Qualified Legal Review
1. Confirm whether distributing `packages/provider-baileys` in a separate repository (recommended before public launch) cleanly isolates `libsignal@6.0.0` (`GPL-3.0`) from the `0BSD` core monorepo.
2. Confirm `LGPL-3.0-or-later` notice and library-replacement compliance for optional `@img/sharp-libvips-*` binaries if prebuilt Docker images of `apps/console` are distributed.
3. Confirm repository owner provenance over all original files prior to committing a root `0BSD` `LICENSE`.
