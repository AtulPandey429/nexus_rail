# NexusRail — Full Audit, Gap Analysis & Phase Implementation Plan

**Status:** Authoritative working audit (code-verified)  
**Initial audit date:** 8 May 2026  
**Last re-review:** 8 May 2026 (post–Phase 1 WIP in local working tree)  
**Scope:** `D:\live\nexus-rail` monorepo (`frontend/`, `backend/`, `contracts/`, `openapi.yaml`, `docs/`)  

> **Supersedes for planning purposes:** [`KNOWN_LIMITATIONS.md`](./KNOWN_LIMITATIONS.md), [`ROADMAP.md`](./ROADMAP.md), and [`PROJECT_GAP_ANALYSIS_PLAN.md`](./PROJECT_GAP_ANALYSIS_PLAN.md) where those files still describe `apps/api` / `apps/web`, Socket.io-as-mandatory P0, or outdated Supabase-guide claims. Keep them for historical context; use **this file** as the implementation backlog.

### Status legend

| Status | Meaning |
| :--- | :--- |
| **FIXED** | Verified closed in current working tree |
| **PARTIAL** | Started / mitigated but not production-complete |
| **STILL OPEN** | Not fixed; still required before honest prod claims |
| **N/A (docs)** | Documentation hygiene item |

> **Deploy note:** Many FIXED/PARTIAL items below exist in the **local uncommitted working tree**, not necessarily on `origin/main`. Commit + deploy before treating them as live in production.

---

## 0. Live Status Dashboard (re-review)

### P0 — Security

| ID | Status | What changed / what remains |
| :--- | :--- | :--- |
| **SEC-01** | **PARTIAL** | Prod gate: unsigned `wallet-login` / `manual-wallet` return 403 when `NODE_ENV=production`. Routes still exist; non-prod still allows address-only JWT. |
| **SEC-02** | **FIXED** | `signature.length >= 10` fallbacks removed; verify fails closed in `backend/src/services/auth.ts`. |
| **SEC-03** | **STILL OPEN** | FE still invents `stellar_sig_*` / `web3_sig_*` and falls back to `/auth/wallet-login` in `frontend/src/lib/wallets.ts`. |
| **SEC-04** | **FIXED** (login path) · **PARTIAL** (orphan helper) | `login()` no longer calls `ensureDefaultUsers()`. Helper still exists and can reset `admin123` if invoked; no dedicated seed script yet. |
| **SEC-05** | **PARTIAL** | `set-trustline-secret` now has `requireAuth`, but still accepts raw `secretKey` in body (any authenticated user). |
| **SEC-06** | **PARTIAL** | Production refuses default `JWT_SECRET`. Issuer seed defaults (`STELLAR_*`, `XRPL_*`) still allowed at boot. |
| **SEC-07** | **STILL OPEN** | Vault master still `ENCRYPTION_MASTER_KEY \|\| JWT_SECRET \|\| hardcoded fallback`. |
| **SEC-08** | **PARTIAL** | Prod CORS allowlist improved (exact origins). Non-prod allows all. No `helmet` / `express-rate-limit`. |
| **SEC-09** | **FIXED** | `GET /admin/dual-rail/credentials` returns `[REDACTED]` (not raw seeds). Note: `/admin/platform/secrets` still returns decrypted vault to admins. |
| **SEC-10** | **STILL OPEN** | SSE still accepts `?token=`; FE still builds stream URLs with JWT in query. |

### P1 — Correctness / product

| ID | Status | What changed / what remains |
| :--- | :--- | :--- |
| **API-01** | **PARTIAL** | Local alias: `GET /rwa/live-prices` → `CryptoController.getRates`. FE still expects `goldUsd`/`goldInr`; API returns `goldUsdPerGram`/`usdInrRate` — shape mismatch. |
| **API-02** | **STILL OPEN** | `apiKey` middleware unused. |
| **API-03** | **STILL OPEN** | `openapi.yaml` still ~30 paths; large swap/admin/portfolio surface undocumented. |
| **FE-01** | **STILL OPEN** | Login `onConnected` can overwrite session with synthetic `usr_*` user. |
| **FE-02** | **STILL OPEN** | No Next `middleware.ts`; `/admin` client-gated only (API `requireAdmin` OK). |
| **FE-03** | **FIXED** | `SiteHeader` uses `user?.role === 'admin'` only (email substring removed). |
| **DEAD-01** | **STILL OPEN** | Privy stub / dead UI / unused constants still present. |
| **DOC-01…03** | **PARTIAL** | This audit + superseded banners on KNOWN_LIMITATIONS/ROADMAP. Older docs still contain `apps/*` paths. |

### P2 — Scale / ops / QA

| ID | Status | What changed / what remains |
| :--- | :--- | :--- |
| **INF-01** | **STILL OPEN** | `RedisCacheService` still in-memory `Map`. |
| **INF-02** | **STILL OPEN** | `SocketService` still console stub (SSE remains checkout realtime). |
| **INF-03** | **PARTIAL** | FE `apps/web` postbuild removed locally. Dual `vercel.json` / `render.yaml` and backend `apps/api` postbuild remain. |
| **QA-01** | **PARTIAL** | Untracked `.github/workflows/ci.yml` runs build + 5 backend tests (incl. `security-auth`). Full suite + FE e2e still missing. |
| **OPS-01** | **STILL OPEN** | In-process SSE emitter; multi-instance fan-out not solved. |

### P3 — Features

| ID | Status |
| :--- | :--- |
| **FEAT-01** Gemini | **STILL OPEN** |
| **FEAT-02** Solana rail | **STILL OPEN** |
| **FEAT-03** Showdowns / upvote UI | **STILL OPEN** |
| **FEAT-04** RWA mint vs reference | **STILL OPEN** |
| **FEAT-05** Analytics COGS/refunds/cash | **STILL OPEN** |

### Production readiness rollup

| Bucket | Count |
| :--- | :--- |
| **FIXED** | SEC-02, SEC-04 (login), SEC-09, FE-03 |
| **PARTIAL** | SEC-01, SEC-05, SEC-06, SEC-08, API-01, DOC-*, INF-03, QA-01 (+ SEC-04 orphan) |
| **STILL OPEN (blockers for honest prod)** | SEC-03, SEC-07, SEC-10, FE-01, FE-02, INF-01, API-03, plus finish PARTIAL security items |

**Verdict after re-review:** Not production-ready yet. Soft launch only after remaining P0 PARTIAL/OPEN items close, WIP is committed/deployed, and `NODE_ENV=production` + real secrets are confirmed on Render/Vercel.

---

## 1. Executive Summary

NexusRail is a **real multi-rail commerce and settlement platform** (Next.js 15 + Express/TypeScript + MongoDB Atlas + Stellar/XRPL/Stripe/Groq + Soroban contracts). Core storefront → cart → multi-rail checkout → ledger verification → admin/treasury flows are implemented and backed by meaningful backend tests.

**Progress since initial audit:** Phase 1 security WIP closed weak signature fallbacks, blocked unsigned wallet login in production, stopped admin password reseed on login, redacted dual-rail credentials, tightened prod CORS, added RWA route alias, role-only admin nav, and a starter CI + security test file.

**Still blocking production claims:**

1. Frontend fake signatures + unsigned login fallback (SEC-03).
2. Vault/issuer default secrets and raw `secretKey` over HTTP (SEC-05/06/07).
3. No rate limit/helmet; SSE JWT in query (SEC-08/10).
4. FE session desync + no Next admin middleware (FE-01/02).
5. In-memory Redis / single-instance SSE (INF-01, OPS-01).
6. OpenAPI drift; CI not full-suite (API-03, QA-01).

```mermaid
flowchart TB
  subgraph done [Fixed or mitigated]
    SigFailClosed[SEC-02 fail-closed verify]
    ProdWalletGate[SEC-01 prod wallet gate]
    CredRedact[SEC-09 credentials redact]
    AdminNav[FE-03 role admin nav]
  end

  subgraph open [Still blocks prod]
    FakeSig[SEC-03 FE fake sigs]
    VaultKey[SEC-07 vault key]
    SseToken[SEC-10 SSE query token]
    RedisMem[INF-01 in-memory Redis]
  end

  done --> SaferDemo[Safer testnet demo]
  open --> NotProd[Not production-ready]
```

---

## 2. Verified System Snapshot

| Layer | Path / stack | Role |
| :--- | :--- | :--- |
| Frontend | `frontend/` — Next.js 15 App Router, React 19, Tailwind | Store, cart, checkout, swap, profile, admin, RWA, guide, agent |
| API proxy | `frontend/src/app/api/v1/[...path]/route.ts` | Same-origin `/api/v1/*` → Render/backend |
| Backend | `backend/` — Express 4.21, TypeScript ESM | Auth, commerce, swap, admin, webhooks, workers |
| Data | MongoDB Atlas via `backend/src/services/mongo.ts` | Users, products, orders, ledger, swaps, bridge, treasury |
| Chains | Stellar Horizon/Soroban, XRPL WSS, Stripe | Settlement + token rails |
| AI | Groq via `backend/src/ai/` | Agent desk tools |
| Contracts | `contracts/` — Soroban `nexus_vault`, `nexus_swap` | On-chain vault/swap (not REST OpenAPI) |
| Deploy | Vercel (`vercel.json`) + Render (`render.yaml`) | FE + API |

```mermaid
flowchart TB
  FE["Next.js frontend Vercel"]
  Proxy["Same-origin /api/v1 proxy"]
  API["Express backend Render"]
  Mongo[("MongoDB Atlas")]
  Chains["Stellar XRPL Stripe"]
  Mem["In-memory Map cache + SSE emitter"]
  Stub["SocketService stub"]

  FE --> Proxy --> API
  API --> Mongo
  API --> Chains
  API --> Mem
  API --> Stub
```

### Strengths (keep)

- Multi-rail checkout (Stellar, XRPL, Stripe, internal ledger) with SSE settlement stream.
- Double-entry wallet / ledger patterns and ledger watcher worker.
- Large admin console (analytics, treasury, AMM, vaults, audit).
- Background workers: bridge relayer, buyback, cashback mint, webhook DLQ, keep-alive.
- Backend automated tests under `backend/test/` plus `scripts/verify-master-flow.mjs`.
- New (WIP): prod unsigned-wallet gate, fail-closed verify, credentials redact, starter CI.

---

## 3. Claim vs Reality Matrix

| Claim | Reality (re-review) | Gap ID | Status |
| :--- | :--- | :--- | :--- |
| Layout `apps/api`, `apps/web` | Canonical trees are `backend/`, `frontend/` | DOC-01 | **PARTIAL** (audit banners; older docs still stale) |
| Redis distributed cache / locks | Still in-memory `Map` | INF-01 | **STILL OPEN** |
| Socket.io realtime rooms | Still console stub; checkout uses SSE | INF-02 | **STILL OPEN** |
| Gemini + Groq agent | Groq only | FEAT-01 | **STILL OPEN** |
| Guide requires Supabase | Guide uses Mongo (older docs stale) | DOC-02 | **PARTIAL** |
| `GET /api/v1/rwa/live-prices` | Local alias exists; FE field shape mismatch | API-01 | **PARTIAL** |
| HTTP 501 RWA/superplatform routers | Not mounted in current backend | DOC-03 | **PARTIAL** |
| Non-custodial auth | Prod blocks unsigned login; FE fake sigs remain | SEC-01 / SEC-03 | **PARTIAL** / **STILL OPEN** |
| “33/33” / production verified | Starter CI (5 tests); FE untested | QA-01 | **PARTIAL** |
| API key gated B2B | Middleware unused | API-02 | **STILL OPEN** |
| OpenAPI complete | Still incomplete vs mounts | API-03 | **STILL OPEN** |

---

## 4. Gap Catalog (with live status)

Severity: **P0** = security / integrity · **P1** = correctness / product contract · **P2** = scale / ops · **P3** = feature backlog.

### 4.1 P0 — Security

| ID | Status | Gap | Evidence (re-review) | Remaining fix |
| :--- | :--- | :--- | :--- | :--- |
| **SEC-01** | **PARTIAL** | Wallet login without cryptographic proof | Prod 403 on `wallet-login` / `manual-wallet`; routes still registered; works in non-prod | Delete routes or keep forever-disabled; never rely on `NODE_ENV` alone; remove FE fallback |
| **SEC-02** | **FIXED** | Weak `signature.length >= 10` fallback | Removed; fail-closed in `auth.ts` | Keep regression test in CI |
| **SEC-03** | **STILL OPEN** | Frontend synthetic signatures | `wallets.ts` still builds `stellar_sig_*` / `web3_sig_*` and calls `wallet-login` | Never invent signatures; hard-error on sign failure; remove unsigned fallback |
| **SEC-04** | **FIXED** / **PARTIAL** | Admin password reseeding on login | Not called from `login()`; `ensureDefaultUsers` orphan remains | Delete helper or move to one-shot seed script; rotate prod admin passwords |
| **SEC-05** | **PARTIAL** | Trustline secret over HTTP | Now `requireAuth`; body still has `secretKey` | Remove endpoint; wallet-extension signing only; never accept seeds in API body |
| **SEC-06** | **PARTIAL** | Default JWT / issuer secrets | Default JWT fatal in prod; issuer seed defaults remain | Refuse default issuer/hot-wallet seeds in production boot |
| **SEC-07** | **STILL OPEN** | Vault key from JWT / hardcoded fallback | `vaultEncryption.service.ts` unchanged pattern | Require `ENCRYPTION_MASTER_KEY` in prod; no hardcoded fallback |
| **SEC-08** | **PARTIAL** | CORS / rate limit / helmet | Prod allowlist improved; no helmet/rate-limit | Add helmet + rate limits on `/auth/*`, `/swap/*`; keep strict CORS |
| **SEC-09** | **FIXED** | Dual-rail credentials dump | Returns `[REDACTED]` | Optionally audit `/admin/platform/secrets` exposure separately |
| **SEC-10** | **STILL OPEN** | SSE JWT via `?token=` | Still accepted; FE still appends token to URL | Stream ticket or cookie/header-only auth |

### 4.2 P1 — Correctness / product contract

| ID | Status | Gap | Evidence (re-review) | Remaining fix |
| :--- | :--- | :--- | :--- | :--- |
| **API-01** | **PARTIAL** | `/rwa/live-prices` | Alias mounted locally → `getRates`; FE expects different field names | Align DTO (`goldUsd` etc.) or update `shop.ts` parser; commit route |
| **API-02** | **STILL OPEN** | Unused API key middleware | Still unused | Wire or delete + unclaim in docs |
| **API-03** | **STILL OPEN** | OpenAPI drift | Still ~30 paths | Expand OpenAPI from `routes/index.ts` mounts |
| **FE-01** | **STILL OPEN** | Login wallet identity desync | `login/page.tsx` `onConnected` synthetic `usr_*` | Persist server `/auth/me` / verify-signature user only |
| **FE-02** | **STILL OPEN** | Client-only admin gate | No `middleware.ts` | Next middleware for `/admin`; keep API `requireAdmin` |
| **FE-03** | **FIXED** | Admin nav by email substring | `SiteHeader` role-only | Done (local WIP) |
| **DEAD-01** | **STILL OPEN** | Privy stub / dead UI | Still present | Delete or feature-flag |
| **DOC-01…03** | **PARTIAL** | Stale docs | Superseded banners added; body text still outdated in places | Rewrite remaining `apps/*` references |

### 4.3 P2 — Scale / operations

| ID | Status | Gap | Evidence (re-review) | Remaining fix |
| :--- | :--- | :--- | :--- | :--- |
| **INF-01** | **STILL OPEN** | In-memory Redis facade | `services/redis.ts` Map | Real Redis/Upstash behind same API |
| **INF-02** | **STILL OPEN** | SocketService stub | Console stub | Document SSE as primary; Socket.io only if product needs it |
| **INF-03** | **PARTIAL** | Dual deploy / legacy postbuild | FE `apps/web` postbuild removed; dual configs + backend `apps/api` postbuild remain | One canonical config each; remove leftover `apps/api` postbuild |
| **QA-01** | **PARTIAL** | CI / FE tests | Starter CI (5 tests); no FE e2e | Full backend suite + Playwright smoke; required checks on `main` |
| **OPS-01** | **STILL OPEN** | In-process SSE emitter | Single-instance only | Redis pub/sub fan-out when scaling API |

### 4.4 P3 — Feature completeness

| ID | Status | Gap | Remaining fix |
| :--- | :--- | :--- | :--- |
| **FEAT-01** | **STILL OPEN** | Gemini not wired | Wire behind env or remove marketing claim |
| **FEAT-02** | **STILL OPEN** | Solana “coming soon” | Implement or remove from UX/marketing |
| **FEAT-03** | **STILL OPEN** | Showdowns / upvote UI | Ship UI or deprecate backend routes |
| **FEAT-04** | **STILL OPEN** | RWA buy reference-only | Explicit label or real mint + custody model |
| **FEAT-05** | **STILL OPEN** | Analytics COGS/refunds/cash | Add ledgers when business needs them |

---

## 5. How to Fix — Solution Patterns

### 5.1 Auth & secrets (Phase 1)

```mermaid
sequenceDiagram
  participant User
  participant FE as Frontend
  participant API as Backend
  participant DB as MongoDB

  User->>FE: Connect wallet
  FE->>API: POST /auth/nonce
  API->>DB: Store nonce TTL
  API-->>FE: nonce
  User->>FE: Sign nonce in wallet
  FE->>API: POST /auth/verify-signature
  Note over API: Fail closed crypto verify only
  API->>DB: Upsert user
  API-->>FE: JWT + user
  Note over FE: Persist server user only no synthetic id
```

**Rules (remaining unchecked items are still required):**

1. ~~Delete or hard-disable unsigned `wallet-login` / `manual-wallet` in production.~~ → **PARTIAL** (prod 403 only)
2. ~~Remove all `signature.length >= 10` fallbacks.~~ → **FIXED**
3. Frontend must never invent signatures; treat verify failure as hard stop. → **STILL OPEN**
4. ~~`ensureDefaultUsers` not on login.~~ → **FIXED**; orphan helper cleanup **STILL OPEN**
5. Production boot fails if `JWT_SECRET` / vault key / issuer seeds are defaults. → **PARTIAL** (JWT only)
6. Never accept chain secret keys over public HTTP. → **PARTIAL** (auth-only, body seed remains)
7. CORS allowlist + rate-limit `/auth/*` and `/swap/*` + helmet. → **PARTIAL** (CORS only)

### 5.2 API contract truth (Phase 2)

1. Enumerate routers in `backend/src/routes/index.ts` as source of truth. → **STILL OPEN**
2. Expand `openapi.yaml`. → **STILL OPEN**
3. `/rwa/live-prices` alias. → **PARTIAL** (shape mismatch remains)
4. Drop dead 501 claims from live docs. → **PARTIAL**

### 5.3 Frontend gates (Phase 3)

1. Next.js `middleware.ts` for `/admin`. → **STILL OPEN**
2. Fix login `onConnected` identity. → **STILL OPEN**
3. Admin nav = `role === 'admin'`. → **FIXED**
4. SSE without long-lived JWT in query. → **STILL OPEN**

### 5.4 Infra (Phase 4)

1. Real Redis behind `RedisCacheService`. → **STILL OPEN**
2. Redis pub/sub for settlement → SSE. → **STILL OPEN**
3. Socket.io optional. → **STILL OPEN** (document SSE)
4. Canonical deploy configs. → **PARTIAL**

### 5.5 Quality (Phase 5)

1. GitHub Actions CI. → **PARTIAL** (starter workflow)
2. Playwright smoke. → **STILL OPEN**
3. Security regression tests. → **PARTIAL** (`security-auth.test.ts` present; expand + always run)

---

## 6. Phase-by-Phase Implementation Plan

### Phase 0 — Doc hygiene & threat model freeze

| Item | Status | Notes |
| :--- | :--- | :--- |
| Publish this audit | **FIXED** | This file |
| Index from README | **FIXED** | Docs index row added |
| Supersede stale plans | **FIXED** | Banners on KNOWN_LIMITATIONS / ROADMAP |
| Freeze threat model | **FIXED** | SEC backlog ordered; statuses tracked in §0 |

**Phase 0 status:** **COMPLETE**

---

### Phase 1 — Auth & secrets lockdown

**Goal:** Honest non-custodial auth; no default-secret prod boot; no public seed endpoints.

| Step | Work | Status |
| :--- | :--- | :--- |
| 1.1 | Fail-closed signature verify; remove length fallbacks | **FIXED** |
| 1.2 | Disable unsigned wallet-login/manual-wallet in prod | **PARTIAL** |
| 1.3 | Remove FE fake-signature / unsigned wallet-login fallback | **STILL OPEN** |
| 1.4 | Stop `ensureDefaultUsers` on login; one-shot seed script | **PARTIAL** (login fixed; seed script missing) |
| 1.5 | Prod-required secrets; dedicated vault key | **PARTIAL** / **STILL OPEN** (JWT yes; vault/issuers no) |
| 1.6 | Remove or ban `set-trustline-secret` body secrets | **PARTIAL** |
| 1.7 | CORS allowlist + rate limit + helmet | **PARTIAL** |
| 1.8 | Redact dual-rail credentials API | **FIXED** |
| 1.9 | Remove JWT from SSE query | **STILL OPEN** |

**Exit criteria:**

- [x] Unsigned wallet auth rejected in production. *(PARTIAL — env-gated; routes remain)*
- [x] Unit tests exist for weak signatures / auth security. *(PARTIAL — `security-auth.test.ts`; expand)*
- [x] Production refuses default `JWT_SECRET`.
- [ ] No authenticated/unauthenticated endpoint accepts a secret key body.
- [ ] Manual pentest checklist for SEC-01…SEC-10 signed off.
- [ ] FE never invents signatures or calls unsigned wallet-login.
- [ ] Vault + issuer defaults refused in production.

**Phase 1 status:** **IN PROGRESS (~50%)** — not done for prod.

---

### Phase 2 — API contract truth

| Step | Work | Status |
| :--- | :--- | :--- |
| 2.1 | Inventory mounts from `routes/index.ts` | **STILL OPEN** |
| 2.2 | Expand `openapi.yaml` | **STILL OPEN** |
| 2.3 | `/rwa/live-prices` alias or FE retarget | **PARTIAL** |
| 2.4 | Sync API_REFERENCE; drop dead 501 claims | **STILL OPEN** / **PARTIAL** |
| 2.5 | API key middleware: wire or delete | **STILL OPEN** |

**Exit criteria:**

- [ ] OpenAPI matches production mounts.
- [ ] RWA price fetch works end-to-end in FE (correct fields).
- [ ] No live doc claims `apps/api` as code tree.

**Phase 2 status:** **NOT STARTED / EARLY** (alias only).

---

### Phase 3 — Frontend session & gates

| Step | Work | Status |
| :--- | :--- | :--- |
| 3.1 | Next `middleware.ts` for `/admin` | **STILL OPEN** |
| 3.2 | Fix login wallet `onConnected` identity | **STILL OPEN** |
| 3.3 | Admin nav by role only | **FIXED** |
| 3.4 | SSE cookie / stream ticket (no JWT query) | **STILL OPEN** |
| 3.5 | Dead PluginsShowcase / unused constants | **STILL OPEN** |

**Exit criteria:**

- [ ] Unauthenticated browser redirected from admin at edge.
- [ ] `nexus_user.id` always equals JWT subject from `/auth/me`.
- [x] No Admin link for non-admin roles.

**Phase 3 status:** **IN PROGRESS (~20%)**.

---

### Phase 4 — Infra readiness (horizontal scale)

| Step | Work | Status |
| :--- | :--- | :--- |
| 4.1 | Real Redis behind `RedisCacheService` | **STILL OPEN** |
| 4.2 | Redis pub/sub → SSE fan-out | **STILL OPEN** |
| 4.3 | Multi-instance worker locks verified | **STILL OPEN** |
| 4.4 | Socket.io only if product needs it | **STILL OPEN** (defer; document SSE) |
| 4.5 | Canonical Vercel/Render; remove legacy postbuild | **PARTIAL** |

**Phase 4 status:** **NOT STARTED** (minor deploy cleanup only).

---

### Phase 5 — Quality gates

| Step | Work | Status |
| :--- | :--- | :--- |
| 5.1 | GitHub Actions build + tests | **PARTIAL** |
| 5.2 | OpenAPI lint / route drift check | **STILL OPEN** |
| 5.3 | Playwright smoke | **STILL OPEN** |
| 5.4 | Security regression tests SEC-01/02 | **PARTIAL** |
| 5.5 | Coverage floor auth + swap | **STILL OPEN** |

**Phase 5 status:** **EARLY** (starter CI only).

---

### Phase 6 — Product backlog

| Priority | Item | Status |
| :--- | :--- | :--- |
| 6.1 | Showdowns + upvote UI | **STILL OPEN** |
| 6.2 | Explicit RWA product decision | **STILL OPEN** |
| 6.3 | Solana rail | **STILL OPEN** |
| 6.4 | Optional Gemini provider | **STILL OPEN** |
| 6.5 | Analytics COGS / refunds / cash | **STILL OPEN** |
| 6.6 | Privy/passkeys | **STILL OPEN** |

**Non-goals (do not revive):**

- Unified single-`page.tsx` master shell from stale `PROJECT_GAP_ANALYSIS_PLAN.md`.
- Mandatory Socket.io if SSE + Redis already meet checkout UX.

**Phase 6 status:** **DEFERRED** until Phases 1–3 (and preferably 5) complete.

---

## 7. Suggested Execution Order

```mermaid
flowchart LR
  P0[Phase0 Docs DONE] --> P1[Phase1 Security IN_PROGRESS]
  P1 --> P2[Phase2 API Truth]
  P1 --> P3[Phase3 FE Gates]
  P2 --> P5[Phase5 CI]
  P3 --> P5
  P1 --> P4[Phase4 Redis SSE]
  P5 --> P6[Phase6 Features]
  P4 --> P6
```

**Next coding sprint:** Finish **Phase 1 remaining** items in this order:

1. SEC-03 FE fake signatures + wallet-login fallback  
2. SEC-05 remove body `secretKey` endpoint  
3. SEC-07 + SEC-06 vault/issuer prod refuse  
4. SEC-08 helmet + rate limit  
5. SEC-10 SSE query token  
6. Then FE-01 / FE-02 / API-01 shape fix  

Do not start Phase 6 features while P0 PARTIAL/OPEN items remain.

---

## 8. File Hotspots (quick reference)

| Area | Paths |
| :--- | :--- |
| Auth | `backend/src/services/auth.ts`, `controllers/auth.controller.ts`, `middleware/auth.ts`, `frontend/src/lib/wallets.ts`, `frontend/src/app/login/page.tsx` |
| Secrets / env | `backend/src/config/env.ts`, `services/vaultEncryption.service.ts`, `routes/swap.routes.ts` |
| Cache / realtime | `backend/src/services/redis.ts`, `sockets/server.ts`, checkout SSE controller/components |
| Admin | `backend/src/routes/admin.routes.ts`, `controllers/admin.controller.ts`, `frontend/src/app/admin/page.tsx`, `SiteHeader.tsx` |
| Contract docs | `openapi.yaml`, `docs/API_REFERENCE.md`, `docs/KNOWN_LIMITATIONS.md`, `docs/ROADMAP.md` |
| Deploy / CI | `vercel.json`, `frontend/vercel.json`, `render.yaml`, `.github/workflows/ci.yml` |

---

## 9. Appendix — Related Documents

| Document | Use after this audit |
| :--- | :--- |
| This file | **Primary backlog + live status** |
| `KNOWN_LIMITATIONS.md` | Historical; partially stale — see superseded banner |
| `ROADMAP.md` | Historical priorities; paths outdated — see superseded banner |
| `SOURCE_OF_TRUTH.md` | Re-verify claims against `backend/` / `frontend/` before trusting |
| `PROJECT_GAP_ANALYSIS_PLAN.md` | Do not implement unified shell plan |
| `FRONTEND_NO_HARDCODE_PLAN.md` | Still useful for FE hardcode review |
| `TESTING_AND_OPERATIONS.md` | Update after Phase 5 CI lands |
| `NEXUS_RAIL_MASTER_ARCHITECTURE.md` | Product UX map; security claims need Phase 1 completion |

---

*Status section updated after code re-review (8 May 2026). Treat FIXED/PARTIAL items as local WIP until committed and deployed.*
