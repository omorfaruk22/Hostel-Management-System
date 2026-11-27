# Roles & Permissions

Permission catalog: `<module>.<action>` (see `backend/src/common/permissions.ts` — `ALL_PERMISSIONS`).
Owner and Admin carry the wildcard `*`. Everyone else gets an explicit list. Permission copies live in the
`roles` collection and are seeded idempotently; edit them in **Admin → ভূমিকা ও অনুমতি** (Roles) — changes
take effect on next request (JWT re-validated against DB permissions per request via guard).

## The 9 roles

| Role (slug) | Scope | Typical users | Highlights |
|---|---|---|---|
| `owner` | Global (all branches) | Organization owner | Wildcard; only role that manages settings/roles/audit freely |
| `admin` | Global | Central admin team | Wildcard; cannot delete owner account or demote owner |
| `branch-manager` | Assigned branches | Branch managers | Infrastructure, students, admissions, allocations, fees read, invoicing, payments verify, attendance, leave/outpass approve, meals, maintenance, inventory, notices, reports |
| `accountant` | Assigned branches | Finance | Fees, invoices, payments (incl. refund/verify), accounting, reports |
| `warden` | Assigned branches | Warden/matron | Allocations, attendance, leave/outpass approve, visitors, meals, complaints (update), maintenance |
| `receptionist` | Assigned branches | Front desk | Students create/update, admissions create, visitors check-in/out, payments read |
| `staff` | Own records | Kitchen/security/cleaners | Own attendance/leave, notices, own complaints create/read |
| `student` | Own records | Enrolled students | Own portal: invoices, payments, attendance, notices; leave/complaint create |
| `guardian` | Linked children | Parents/guardians | Own portal: children overview, invoices, payments, notices |

Branch-bound roles (`branch-manager`, `accountant`, `warden`, `receptionist`) only see their
`assignedBranches`; the server injects that filter into every list query and asserts it on every
get/update/delete — the client cannot widen it.

## Default permission sets (as seeded)

> Exact lists: `DEFAULT_ROLE_PERMISSIONS` in `backend/src/common/permissions.ts`. Summary:

- **branch-manager** — dashboard, branches.read/update, infrastructure.*, students.*, guardians read/create/update,
  admissions.*, allocations.*, fees.read, invoices.*, payments read/create/verify, accounting.read,
  attendance.*, leave/outpass read+create+approve, visitors.*, meals.*, complaints read/create/update,
  maintenance.*, staff.read, inventory.*, notices/notifications read+create, reports.*
- **accountant** — dashboard, branches.read, infrastructure.read, students/guardians read, fees.*, invoices.*,
  payments.* (all), accounting.*, reports.*, notices/notifications read
- **warden** — dashboard, branches.read, infrastructure.read, students/guardians read, allocations.*,
  attendance.*, leave/outpass approve, visitors.*, meals.*, complaints update, maintenance.*,
  notices manage, reports.read
- **receptionist** — dashboard, branches.read, infrastructure.read, students.read/create/update,
  guardians.read/create/update, admissions.read/create, allocations.read/create, visitors.*, payments.read,
  notices/notifications read, documents.manage
- **staff** — dashboard.read, notices/notifications read, leave.read/create, attendance.read, complaints.read
- **student** — notices/notifications read, leave.create, outpass.create, complaints.create, meals.read
- **guardian** — notices/notifications read

## Full catalog (ALL_PERMISSIONS)

```
dashboard.read
branches.read branches.create branches.update branches.manage
infrastructure.read infrastructure.create infrastructure.update infrastructure.delete
students.read students.create students.update students.delete
guardians.read guardians.create guardians.update guardians.delete
admissions.read admissions.create admissions.approve
allocations.read allocations.create allocations.manage
fees.read fees.manage
invoices.read invoices.create invoices.manage
payments.read payments.create payments.verify payments.refund payments.manage
accounting.read accounting.manage
attendance.read attendance.manage
leave.read leave.create leave.approve
outpass.read outpass.create outpass.approve
visitors.read visitors.manage
meals.read meals.manage
complaints.read complaints.create complaints.update
maintenance.read maintenance.manage
staff.read staff.create staff.update staff.delete
payroll.read payroll.manage
inventory.read inventory.manage
notices.read notices.manage
notifications.read
reports.read reports.export
users.read users.manage
roles.read roles.manage
settings.read settings.manage
audit-logs.read
documents.manage
```

## Portal vs console

- **Console** (`/(app)/*`) — back-office roles only (owner…receptionist). Nav filtered by role.
- **Portals** (`/portal/student|guardian|staff`) — exactly one role each; other roles are redirected
  to their own home (`/dashboard` or their portal root) by `PortalShell`.
