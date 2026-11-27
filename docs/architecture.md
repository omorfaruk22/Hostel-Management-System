# Architecture

## System context

```
        ┌──────────────────────────────────────────────────────────┐
        │                     MongoDB Atlas                          │
        │  (system of record — decimal money, branch-scoped docs)    │
        └───────────────▲──────────────────────────────────────────┘
                        │ TLS / SRV
        ┌───────────────┴───────────────┐        ┌─────────────────┐
        │   NestJS 10 REST API           │  JSON  │  Next.js 15 UI  │
        │   /api/v1/*  (stateless)       ├────────►  (SSR/static)   │
        │   JWT access+refresh, RBAC     │  ◄──────┤  Bangla-first   │
        │   Swagger at /api/docs         │  Bearer │  portals + admin│
        └────────────────────────────────┘        └─────────────────┘
              Docker (VPS/AWS)                    Vercel (or Docker)
```

## Backend design

- **Modular monolith** — one NestJS app, one module per domain (see `src/modules/*`). Each module owns
  its controller, service, schema and DTOs. Modules communicate through providers, never through
  cross-module collection access.
- **Uniform response envelope** — `ResponseInterceptor` wraps success payloads as
  `{ success: true, data, meta? }`; `GlobalExceptionFilter` renders failures as
  `{ success: false, error: { message, code, details? } }`. The frontend unwraps `data` automatically.
- **AuthN** — short-lived JWT **access token** (Authorization: Bearer) + rotating **refresh token**
  (httpOnly cookie). Passwords hashed with bcrypt (cost 12). Login is throttled; accounts lock after
  repeated failures.
- **AuthZ / RBAC** — `@Permissions('module.action')` on every mutating route, enforced by a global
  `PermissionsGuard`. Roles carry explicit permission lists; `owner` and `admin` hold `*`.
- **Branch scoping** — `BranchScopeService` injects the caller's `assignedBranches` into list filters,
  asserts scope on get/update/delete, and resolves the write-branch on create. Owner/admin bypass.
- **Money** — BSON **Decimal128** everywhere (`money` helper in `common/utils/money.ts`). Arithmetic is
  done in integer paisa internally and stored as Decimal128; JSON output uses getters when available and
  the frontend additionally normalizes `{$numberDecimal}` → number.
- **Idempotency** — payment/refund creation requires an idempotency key (header or body); duplicate keys
  return the original record instead of double-charging.
- **Audit log** — `AuditService` records `{ actorId, actorLabel, action, module, targetId, branch,
  before?, after?, timestamp }` for every mutation. Read via `/api/v1/audit-logs` (owner/admin).
- **Validation** — global `ValidationPipe({ whitelist: true, transform: true })`; DTOs use
  class-validator. Unknown properties are stripped.
- **Rate limiting** — `@nestjs/throttler` globally (default 120 req / 60 s), with stricter buckets on
  `/auth/login`, `/auth/forgot-password`, `/settings/contact`.
- **Uploads** — local disk (`STORAGE_MODE=local`) or Cloudinary/S3 (switch via env).

## Frontend design

- **Next.js App Router**. Route groups:
  - `(public)` — marketing/landing, contact, auth screens. No auth required.
  - `(app)` — back-office console. Client-side guard (`AppShell`) requires auth + back-office role;
    nav is filtered per role from `components/layout/nav.ts`.
  - `(portal)` — `/portal/student|guardian|staff`. `PortalShell kind=…` requires the matching role.
- **Thin route files** — every `page.tsx` only exports `metadata` + renders one component from
  `components/pages/**`. All logic lives in components; pages stay trivially reviewable.
- **CRUD framework** — `components/crud/crud-page.tsx` provides a generic list/search/filter/
  paginate/create/edit/delete screen driven by declarative `fields` + `columns` definitions.
- **Data layer** — `lib/api.ts`: typed fetch wrapper, Bearer injection, Decimal128 unwrapping,
  envelope unwrapping, `ApiRequestError` with Bangla messages.
- **i18n** — `lib/i18n.ts` scaffold; UI is Bangla by default, English strings selectable in the shell.
- **Theming** — Tailwind + CSS variables; dark mode via `.dark` class (persisted in localStorage).

## Security model summary

| Layer | Control |
|---|---|
| Transport | HTTPS/TLS terminates at Vercel / Nginx or ALB; Atlas SRV with TLS |
| Auth | bcrypt(12), JWT access (15 m) + rotating refresh (7 d), httpOnly cookie |
| RBAC | Permission guard on every route; 9 seeded roles, editable copies in DB |
| Branch isolation | Server-side branch filter/assert; never trust client-sent branch alone |
| Input | DTO validation + whitelist stripping; rate limits; helmet headers |
| Secrets | `.env` only, never committed; secrets injected by the platform |
| Audit | Append-only audit collection for every mutation |

## Failure & consistency notes

- Payment writes use an idempotency key and are applied inside a single Mongo transaction where the
  deployment supports replica-set transactions (Atlas does; the in-memory test replSet does too).
- Soft-delete only for branches (financial history must survive); other deletes are guarded by
  permission + branch scope.
- PDF/report generation is synchronous for small ranges; large exports should be run during off-peak.
