# API Reference

Base URL: `/api/v1` (URI versioning). Interactive OpenAPI/Swagger UI: **`/api/docs`**
(Bearer auth supported — click *Authorize* and paste the `accessToken`).

## Conventions

- **Envelope** — every response is `{ "success": true, "data": ..., "meta"?: { page, limit, total, totalPages } }`
  or `{ "success": false, "error": { "message", "code"?, "details"? } }`.
- **Auth** — `POST /auth/login` returns `{ accessToken, refreshToken, user }`. Send
  `Authorization: Bearer <accessToken>`. Refresh via `POST /auth/refresh` (httpOnly cookie) — the frontend
  does this automatically.
- **Lists** — `?page=1&limit=20&search=…&branch=<id>&sort=-createdAt`. Branch filter is applied
  **server-side** from the caller's assigned branches; client-sent `branch` can only narrow further.
- **Money** — stored as BSON Decimal128; serialized as `{$numberDecimal:"…"}` in raw lean output
  (the frontend normalizes this to numbers automatically).
- **Idempotency** — `POST /payments` and `POST /payments/refunds` accept an `Idempotency-Key` header
  (or `idempotencyKey` in body). Re-sending the same key returns the original result.
- **Errors** — 400 validation, 401 unauthenticated, 403 permission/branch-scope denied, 404 missing,
  409 conflict (e.g. duplicate), 429 throttled. Messages are Bangla where user-facing.
- **Roles** — `auth` = any authenticated user (own-record scoping applies) · `public` = no auth.

## Endpoint catalog

*(Auto-generated from the source at the time of writing — 172+ routes. Swagger at `/api/docs` is authoritative.)*

### `accounting`
- `GET    /api/v1/accounting/accounts` — accounting.read
- `POST   /api/v1/accounting/accounts` — accounting.manage
- `PATCH  /api/v1/accounting/accounts/:id` — accounting.manage
- `PATCH  /api/v1/accounting/accounts/:id/remove` — accounting.manage
- `GET    /api/v1/accounting/cashbook` — accounting.read
- `GET    /api/v1/accounting/expenses` — accounting.read
- `POST   /api/v1/accounting/expenses` — accounting.manage
- `POST   /api/v1/accounting/income` — accounting.manage
- `GET    /api/v1/accounting/profit-loss` — accounting.read
- `GET    /api/v1/accounting/summary` — accounting.read
- `GET    /api/v1/accounting/transactions` — accounting.read
- `POST   /api/v1/accounting/transfer` — accounting.manage

### `admissions`
- `GET    /api/v1/admissions` — admissions.read
- `POST   /api/v1/admissions` — admissions.create
- `GET    /api/v1/admissions/:id` — admissions.read
- `POST   /api/v1/admissions/:id/approve` — admissions.approve
- `PATCH  /api/v1/admissions/:id/reject` — admissions.approve
- `PATCH  /api/v1/admissions/:id/verify` — admissions.approve
- `POST   /api/v1/admissions/apply` — public

### `allocations`
- `GET    /api/v1/allocations` — allocations.read
- `POST   /api/v1/allocations/check-in` — allocations.create
- `POST   /api/v1/allocations/check-out` — allocations.manage
- `POST   /api/v1/allocations/transfer` — allocations.manage

### `app`
- `GET    /api/v1/health` — public

### `attendance`
- `GET    /api/v1/attendance` — attendance.read
- `POST   /api/v1/attendance/bulk` — attendance.manage
- `GET    /api/v1/attendance/report` — attendance.read

### `audit-logs`
- `GET    /api/v1/audit-logs` — audit-logs.read
- `GET    /api/v1/audit-logs/:id` — audit-logs.read
- `GET    /api/v1/audit-logs/facets` — audit-logs.read

### `auth`
- `POST   /api/v1/auth/forgot-password` — public
- `POST   /api/v1/auth/login` — public
- `POST   /api/v1/auth/logout` — auth
- `GET    /api/v1/auth/me` — auth
- `POST   /api/v1/auth/refresh` — public
- `POST   /api/v1/auth/reset-password` — public

### `branches`
- `GET    /api/v1/branches` — branches.read
- `POST   /api/v1/branches` — branches.create
- `GET    /api/v1/branches/:id` — branches.read
- `PATCH  /api/v1/branches/:id` — branches.update
- `PATCH  /api/v1/branches/:id/activate` — branches.manage
- `PATCH  /api/v1/branches/:id/assign-manager` — branches.manage
- `PATCH  /api/v1/branches/:id/deactivate` — branches.manage
- `PATCH  /api/v1/branches/:id/status` — branches.update
- `GET    /api/v1/branches/active` — branches.read
- `GET    /api/v1/branches/public` — public

### `complaints`
- `GET    /api/v1/complaints` — auth
- `POST   /api/v1/complaints` — complaints.create
- `PATCH  /api/v1/complaints/:id` — complaints.update

### `dashboard`
- `GET    /api/v1/dashboard/summary` — dashboard.read

### `fees`
- `GET    /api/v1/fee-structures` — fees.read
- `POST   /api/v1/fee-structures` — fees.manage
- `DELETE /api/v1/fee-structures/:id` — fees.manage
- `PATCH  /api/v1/fee-structures/:id` — fees.manage

### `guardians`
- `GET    /api/v1/guardians` — guardians.read
- `POST   /api/v1/guardians` — guardians.create
- `DELETE /api/v1/guardians/:id` — guardians.delete
- `GET    /api/v1/guardians/:id` — guardians.read
- `PATCH  /api/v1/guardians/:id` — guardians.update

### `infrastructure`
- `GET    /api/v1/beds` — infrastructure.read
- `POST   /api/v1/beds` — infrastructure.create
- `DELETE /api/v1/beds/:id` — infrastructure.delete
- `PATCH  /api/v1/beds/:id` — infrastructure.update
- `GET    /api/v1/buildings` — infrastructure.read
- `POST   /api/v1/buildings` — infrastructure.create
- `DELETE /api/v1/buildings/:id` — infrastructure.delete
- `GET    /api/v1/buildings/:id` — infrastructure.read
- `PATCH  /api/v1/buildings/:id` — infrastructure.update
- `GET    /api/v1/floors` — infrastructure.read
- `POST   /api/v1/floors` — infrastructure.create
- `DELETE /api/v1/floors/:id` — infrastructure.delete
- `PATCH  /api/v1/floors/:id` — infrastructure.update
- `GET    /api/v1/rooms` — infrastructure.read
- `POST   /api/v1/rooms` — infrastructure.create
- `DELETE /api/v1/rooms/:id` — infrastructure.delete
- `GET    /api/v1/rooms/:id` — infrastructure.read
- `PATCH  /api/v1/rooms/:id` — infrastructure.update

### `inventory`
- `GET    /api/v1/inventory/low-stock` — inventory.read
- `GET    /api/v1/inventory/movements` — inventory.read
- `POST   /api/v1/inventory/movements` — inventory.manage
- `GET    /api/v1/inventory/products` — inventory.read
- `POST   /api/v1/inventory/products` — inventory.manage
- `DELETE /api/v1/inventory/products/:id` — inventory.manage
- `PATCH  /api/v1/inventory/products/:id` — inventory.manage
- `GET    /api/v1/inventory/suppliers` — inventory.read
- `POST   /api/v1/inventory/suppliers` — inventory.manage
- `DELETE /api/v1/inventory/suppliers/:id` — inventory.manage
- `PATCH  /api/v1/inventory/suppliers/:id` — inventory.manage

### `invoices`
- `GET    /api/v1/invoices` — invoices.read
- `POST   /api/v1/invoices` — invoices.create
- `GET    /api/v1/invoices/:id` — invoices.read
- `POST   /api/v1/invoices/:id/void` — invoices.manage
- `POST   /api/v1/invoices/apply-late-fees` — invoices.manage
- `POST   /api/v1/invoices/generate-monthly` — invoices.manage

### `leave`
- `GET    /api/v1/leave-requests` — auth
- `POST   /api/v1/leave-requests` — auth
- `PATCH  /api/v1/leave-requests/:id/review` — leave.approve

### `maintenance`
- `GET    /api/v1/maintenance` — maintenance.read
- `POST   /api/v1/maintenance` — maintenance.manage
- `PATCH  /api/v1/maintenance/:id` — maintenance.manage

### `meals`
- `GET    /api/v1/meals/menus` — meals.read
- `POST   /api/v1/meals/menus` — meals.manage
- `GET    /api/v1/meals/plans` — meals.read
- `POST   /api/v1/meals/plans` — meals.manage
- `DELETE /api/v1/meals/plans/:id` — meals.manage
- `PATCH  /api/v1/meals/plans/:id` — meals.manage
- `GET    /api/v1/meals/preferences` — meals.read
- `POST   /api/v1/meals/preferences` — meals.manage
- `GET    /api/v1/meals/records` — meals.read
- `POST   /api/v1/meals/records` — meals.manage
- `GET    /api/v1/meals/report` — meals.read

### `notices`
- `GET    /api/v1/notices` — notices.read
- `POST   /api/v1/notices` — notices.manage
- `DELETE /api/v1/notices/:id` — notices.manage
- `PATCH  /api/v1/notices/:id` — notices.manage
- `GET    /api/v1/notices/feed` — auth

### `notifications`
- `DELETE /api/v1/notifications/:id` — auth
- `PATCH  /api/v1/notifications/:id/read` — auth
- `GET    /api/v1/notifications/mine` — auth
- `POST   /api/v1/notifications/read-all` — auth
- `GET    /api/v1/notifications/unread-count` — auth

### `outpass`
- `GET    /api/v1/outpasses` — auth
- `POST   /api/v1/outpasses` — auth
- `PATCH  /api/v1/outpasses/:id/return` — outpass.approve
- `PATCH  /api/v1/outpasses/:id/review` — outpass.approve

### `payments`
- `GET    /api/v1/payments` — payments.read
- `POST   /api/v1/payments` — payments.create
- `POST   /api/v1/payments/:id/verify` — payments.verify
- `GET    /api/v1/payments/reconciliation` — payments.read
- `POST   /api/v1/payments/refunds` — payments.refund
- `GET    /api/v1/payments/refunds/list` — payments.read
- `POST   /api/v1/payments/webhook/sslcommerz` — public

### `payroll`
- `GET    /api/v1/payroll` — payroll.read
- `POST   /api/v1/payroll/:id/pay` — payroll.manage
- `POST   /api/v1/payroll/generate` — payroll.manage

### `portal` (role portals — Bearer auth; role enforced server-side)
- `GET    /api/v1/portal/me` — any authenticated user
- `GET    /api/v1/portal/student/overview` — student
- `GET    /api/v1/portal/student/invoices` — student
- `GET    /api/v1/portal/student/payments` — student
- `GET    /api/v1/portal/student/attendance` — student
- `GET    /api/v1/portal/student/allocations` — student
- `GET    /api/v1/portal/guardian/overview` — guardian
- `GET    /api/v1/portal/guardian/child/:studentId` — guardian (must be linked; 403 otherwise)
- `GET    /api/v1/portal/guardian/notices` — guardian
- `GET    /api/v1/portal/staff/overview` — staff
- `GET    /api/v1/portal/staff/attendance` — staff
- `GET    /api/v1/portal/staff/notices` — staff

### `reports`
- `GET    /api/v1/reports/:type` — reports.read
- `GET    /api/v1/reports/types` — reports.read

### `roles`
- `GET    /api/v1/roles` — roles.read
- `POST   /api/v1/roles` — roles.manage
- `DELETE /api/v1/roles/:id` — roles.manage
- `PATCH  /api/v1/roles/:id` — roles.manage
- `GET    /api/v1/roles/permissions` — roles.read

### `settings`
- `GET    /api/v1/settings` — settings.read
- `PATCH  /api/v1/settings` — settings.manage
- `POST   /api/v1/settings/contact` — public
- `GET    /api/v1/settings/contact-messages` — settings.manage
- `PATCH  /api/v1/settings/contact-messages/:id` — settings.manage
- `GET    /api/v1/settings/public` — public

### `staff`
- `GET    /api/v1/staff` — staff.read
- `POST   /api/v1/staff` — staff.create
- `DELETE /api/v1/staff/:id` — staff.delete
- `GET    /api/v1/staff/:id` — staff.read
- `PATCH  /api/v1/staff/:id` — staff.update
- `PATCH  /api/v1/staff/:id/status` — staff.update

### `students`
- `GET    /api/v1/students` — students.read
- `POST   /api/v1/students` — students.create
- `GET    /api/v1/students/:id` — students.read
- `PATCH  /api/v1/students/:id` — students.update
- `PATCH  /api/v1/students/:id/archive` — students.delete
- `POST   /api/v1/students/:id/documents` — documents.manage

### `uploads`
- `GET    /api/v1/uploads/files/:y/:m/:name` — public

### `users`
- `GET    /api/v1/users` — users.read
- `POST   /api/v1/users` — users.manage
- `GET    /api/v1/users/:id` — users.read
- `PATCH  /api/v1/users/:id` — users.manage
- `POST   /api/v1/users/:id/reset-password` — users.manage
- `POST   /api/v1/users/change-password` — auth
- `GET    /api/v1/users/me` — auth

### `visitors`
- `GET    /api/v1/visitors` — visitors.read
- `PATCH  /api/v1/visitors/:id/check-out` — visitors.manage
- `POST   /api/v1/visitors/check-in` — visitors.manage
