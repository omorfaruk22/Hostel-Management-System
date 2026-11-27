# হোস্টেল ম্যানেজমেন্ট সিস্টেম — Multi-Branch Hostel Management System

A production-oriented, **Bangla-first**, multi-branch hostel operations platform built for Bangladesh:
admissions, bed allocation, fee & invoicing, payment collection, accounting ledger, attendance, meals,
complaints, maintenance, payroll and role-based portals for **Owner, Admin, Branch Manager, Accountant,
Warden, Receptionist, Staff, Student and Guardian** (9 roles).

- **Backend** — NestJS 10 + Mongoose (MongoDB Atlas), JWT auth (access + refresh), RBAC with branch
  scoping, Decimal128 money, audit logging, rate limiting, idempotency for money movements, OpenAPI docs.
- **Frontend** — Next.js 15 (App Router, React 19) + Tailwind CSS, Bangla-first UI with English toggle,
  3 portals (student/guardian/staff) + admin console for back-office roles.
- **Database** — MongoDB Atlas (user-supplied URI; never committed).

> **No deployment is performed by this repository.** It ships complete source, tests, Dockerfiles,
> Compose, CI and step-by-step deployment docs. You bring the Atlas cluster and the servers.

---

## Quick start (local)

```bash
# 0) Prereqs: Node 20+, npm 10+, a MongoDB Atlas URI (or local mongod)
cp backend/.env.example backend/.env     # then EDIT: MONGODB_URI, JWT secrets
cp frontend/.env.example frontend/.env.local   # default: same-origin /api/v1 proxy via Next rewrites — no URL needed

# 1) One-shot bootstrap
./scripts/setup-local.sh

# 2) Seed roles + the single owner account (idempotent)
cd backend && npm run seed && cd ..

# 3) Run (two terminals)
cd backend  && npm run start:dev        # API → http://localhost:4000/api/v1  (docs: /api/docs)
cd frontend && npm run dev              # UI  → http://localhost:3000
```

Default seeded owner: `OWNER_EMAIL` / `OWNER_PASSWORD` from `backend/.env`
(defaults `owner@hostel.com` / `ChangeMe@123` — **change immediately**).
The seed inserts **only** roles, the owner account and the org-settings document —
it never inserts demo branches/students/financials.

## Repository layout

```
backend/            NestJS 10 REST API (modules per domain; schemas via Mongoose)
  src/modules/      auth, users, roles, settings, branches, infrastructure (buildings/floors/rooms/beds),
                    students, guardians, admissions, allocations, fees, invoices, payments, accounting,
                    attendance, leave, outpass, visitors, meals, complaints, maintenance, staff, payroll,
                    inventory, notices, notifications, reports, audit-logs, dashboard, portal, uploads
  test/             e2e suite (mongodb-memory-server; no Atlas needed)
frontend/           Next.js 15 App Router app
  src/app/(public)  landing, about, contact, login, forgot/reset password
  src/app/(app)     admin console (33 screens, thin page.tsx wrappers)
  src/app/(portal)  /portal/{student,guardian,staff} — role-locked portals
  src/components/   ui kit (ui/core), crud framework, layout shells, page components
docs/               architecture, roles & permissions, API reference, database, deployment
database/           schema/index reference
scripts/            local bootstrap helpers
.github/workflows/  CI: backend build+e2e, frontend typecheck+build, docker image builds
docker-compose.yml  optional full-stack local orchestration
```

## Documentation

| Doc | What's inside |
|---|---|
| [docs/architecture.md](docs/architecture.md) | System design, security model, money handling, module map |
| [docs/roles-and-permissions.md](docs/roles-and-permissions.md) | All 9 roles mapped to the permission catalog |
| [docs/api.md](docs/api.md) | API conventions + endpoint catalog (Swagger UI at `/api/docs`) |
| [docs/database.md](docs/database.md) | Collections, key fields, Decimal128 money, index strategy |
| [docs/deployment.md](docs/deployment.md) | **Production guide: Vercel (FE) + VPS/AWS Docker (BE) + Atlas** |
| [database/schema-overview.md](database/schema-overview.md) | Entity overview & relationships |

## Key facts

- **Money** is stored as BSON **Decimal128** and exposed to the frontend as plain numbers
  (frontend also unwraps `{$numberDecimal}` defensively). Always use `৳` (BDT) formatting.
- **Idempotency**: payment creation and other money endpoints accept an idempotency key; retries are safe.
- **Branch scoping**: branch-bound roles (branch-manager, accountant, warden, receptionist) only see and
  mutate their assigned branches; owner/admin see everything.
- **Audit log**: every mutating action writes an audit entry (module, action, actor, branch, before/after).
- **Language**: UI defaults to Bangla (`bn`); English toggle in the shell. Code/comments are English.
- **Same-origin API**: the browser calls `/api/v1/*` on whatever host serves Next, and Next proxies it
  to the backend (`BACKEND_URL`, default `http://127.0.0.1:4000`) — no CORS surprises, works in any preview/self-host.
  For split hosting (Vercel → separate API host) set `NEXT_PUBLIC_API_URL` to the absolute API URL instead.
- **Testing**: `cd backend && npm run test:e2e` — 16 end-to-end specs run against an in-memory MongoDB.

## Health & docs endpoints

- `GET /api/v1/health` — liveness/readiness (mongo state, uptime)
- `GET /api/docs` — Swagger UI (Bearer auth supported)

## License

UNLICENSED — private commercial project. All rights reserved.
