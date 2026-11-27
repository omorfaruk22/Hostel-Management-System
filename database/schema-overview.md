# Database Schema Overview (MongoDB / Mongoose)

MongoDB is schemaless at the wire level, but every collection below is governed by a Mongoose schema in
`backend/src/modules/**` (`@Schema` classes). This document is the map; the source is authoritative.

## Entity relationships (logical)

```
Branch 1─┬─< Building 1─< Floor 1─< Room 1─< Bed
         ├─< Student >──1 Guardian (linked via Student.guardian)
         ├─< Allocation >── Student, Bed  (one active allocation per bed; check-in/out/transfer)
         ├─< Invoice >── Student, FeeStructure
         ├─< Payment >── Invoice (idempotent; optional SSLCommerz webhook)
         ├─< Attendance, LeaveRequest, Outpass, Visitor, MealRecord, MealPreference
         └─< Notice (branch=null ⇒ global)

User (role=student|guardian|staff, branch-scoped for back-office) ──links──► Student | Guardian | Staff
Role <─ permissions[] (wildcard for owner/admin)
Settings (singleton) ── orgName, invoice numbering, late-fee policy, notifications
Counter ── atomic sequences for employeeId, invoice numbers, admission numbers
AuditLog ── append-only mutation journal (module, action, actor, branch, before/after)
```

## Collections (48)

**Identity & access** — `users`, `roles`, `refreshTokens`, `resetTokens`, `settings`, `contactMessages`, `notifications`, `auditLogs`, `counters`

**Organization & infrastructure** — `branches`, `buildings`, `floors`, `rooms`, `beds`

**People** — `students`, `guardians`, `staff`, `admissions`

**Room operations** — `allocations`, `attendance`, `leaveRequests`, `outpasses`, `visitors`

**Finance** — `feeStructures`, `invoices`, `payments`, `refunds`, `webhookEvents`,
`accounts`, `transactions`, `expenses`

**Meals & services** — `mealPlans`, `dailyMenus`, `mealPreferences`, `mealRecords`,
`complaints`, `maintenance`, `inventory`, `suppliers`, `stockMovements`

**Communication & insight** — `notices`, `reports`*, `dashboard`* (no collections — computed), `payrolls`

\* `reports` and `dashboard` are computed views over the above; no dedicated collections.

## Money & decimals

All monetary paths (`amount`, `dueAmount`, `paidAmount`, `total`, `balance`, salary components…) are
BSON **Decimal128** via the `money` helper (`common/utils/money.ts`), with `get/set` converters that
expose plain JS numbers in non-lean paths. Lean queries bypass getters, so raw JSON emits
`{"$numberDecimal":"1234.50"}`; the Next.js fetch layer normalizes these to numbers automatically.

## Time & timezone

- Timestamps stored as BSON Date (UTC). Bangladesh local day boundaries elsewhere (e.g. visitor
  `checkInAt` filters) use `+06:00` offsets explicitly.
- TTL: `refreshTokens`/`resetTokens` carry expiry indices — Mongo deletes them automatically.

## Index strategy (highlights)

~140 explicit indexes/`index: true` declarations. Key ones:

- `users.email` unique · `roles.slug` unique · `students.studentId` unique · `students.branch`
- `invoices.(branch, student, status)` · `invoices.number` unique · `payments.idempotencyKey` unique (sparse)
- `allocations.(bed, status)` partial-active uniqueness enforced at app level + compound index
- `attendance.(date, branch)` · `leaveRequests.(person, status)`
- `auditLogs.(module, createdAt)` · `auditLogs.(branch, createdAt)`
- `notices.(audience, status, pinned)`

## Data integrity rules (application-enforced)

1. One **active allocation** per bed (checked transactionally on check-in/transfer).
2. Payments never exceed `invoice.dueAmount` without an explicit override permission.
3. Branch documents are **soft-deleted** (`status=inactive`) — financial history is immutable.
4. `student.guardian` links a guardian user account; guardian portal endpoints 403 if not linked.
5. Invoice numbers & employee IDs come from the `counters` collection (atomic `$inc`).

## Seed data

`npm run seed` creates: 9 roles (with permission lists), the single owner user (from env), and the
settings singleton. **No** demo academic/financial data is ever inserted.
