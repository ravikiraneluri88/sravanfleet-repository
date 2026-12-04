# Sravan Operations Hub — Implementation Architecture

## Product decisions

- Product name: Sravan Operations Hub
- Initial audience: 50–100 internal users
- Platforms: desktop web and Android-friendly installable PWA
- Hosting: hybrid
- Access: internal company users only; no customer or external transporter accounts in v1
- Existing asset: `ravikiraneluri88/sravanfleet` contains an existing LR/fleet workspace and early Supabase configuration. Preserve and migrate its useful LR, customer, vehicle and driver workflows.

## System context

```mermaid
flowchart TB
  subgraph Clients
    W[Desktop web]
    M[Android PWA]
  end
  W --> EDGE[HTTPS application edge]
  M --> EDGE
  EDGE --> APP[React application + authenticated API]
  APP --> AUTH[Supabase Auth]
  APP --> DB[(Managed PostgreSQL)]
  APP --> RT[Realtime messaging]
  APP --> FILES[Private document storage]
  APP --> CALLS[WebRTC / managed voice provider]
  OFFICE[Office integration node] <--> DB
  OFFICE --> BACKUP[Encrypted backup target]
  OFFICE --> ERP[Existing office systems / scanners]
```

## Hybrid hosting model

1. **Cloud control plane:** application hosting, authentication, PostgreSQL, realtime messaging, private object storage and remote access.
2. **Office integration node:** optional small Linux server/VM for local printer/scanner integration, scheduled exports, local operational cache and encrypted backup staging.
3. **Connectivity resilience:** the PWA may cache the application shell and queue selected draft updates, but must show an explicit offline/sync-pending state. Do not silently accept conflicting edits.
4. **No split-brain database:** PostgreSQL in the cloud remains the system of record. The office node is an integration/cache/backup component, not an independently writable second master.

## Application modules

### Core platform
- Organization/workspace, employee profiles, departments, roles and permissions.
- Admin-controlled invitation and deactivation.
- Global search, notification centre, activity history and audit logs.

### Operations
- Master job with unique reference and configurable workflow.
- Tasks with owner, department, priority, due date, blocker reason and completion evidence.
- Job timeline/event history and job-specific conversation.
- Import/export customs workflows.
- Vessel/stevedoring shifts, cargo tonnage, labour/equipment and tally.
- Warehouse inward/outward, stock ledger, cargo location and reconciliation.
- Container yard gate-in/gate-out, location/stacking, status and detention.
- Transport fleet (owned/hired), driver, trip, route, LR, e-Way Bill and proof of delivery.
- Document vault with private storage and metadata.

### Communication
- Company announcements, department rooms, direct messages and job conversations.
- Text, attachment and voice-message types.
- One-to-one voice calls first; group calls can follow after pilot.
- Call provider tokens must be minted by a trusted server function. Never expose provider secrets in browser code.
- Presence, unread counts, missed-call notices and notification preferences.

## Finance workflow and permissions

1. Operations records a completed or billable activity against a job, including quantity, unit, rate, source department and supporting evidence.
2. Finance staff validate the job, customer/vendor, rate card, GST treatment and supporting documents; they prepare customer invoices and record vendor bills.
3. Finance manager approves or rejects each financial document. The database must enforce approval permissions independently of the UI. Super admin has emergency administrative authority with an audit trail.
4. Approved customer invoices can be issued; payments are allocated against invoices and vendor bills. Partial payments, credit notes, cancellations and overdue ageing are tracked.
5. Every document has a unique company-wide sequence, immutable status history, preparer/approver identity and linked job reference.
6. Accounting integration uses a provider-neutral adapter behind a trusted server-side connector/office integration node. The accounting product/version is currently unknown, so no provider-specific driver or live posting is enabled. Use idempotency keys, versioned ledger/tax/voucher mappings, retry queue and reconciliation; never expose accounting credentials in the browser. The accounting package remains authoritative for posted vouchers and official ledger balances.

### Finance role matrix

| Role | Finance access |
|---|---|
| Finance staff | View finance registers, prepare customer invoices, record vendor bills, capture payments, attach evidence; cannot approve/issue |
| Finance manager | All finance staff permissions plus approve/reject/issue and queue Tally sync |
| Management | Read-only company financial overview and reports |
| Super admin | Administrative oversight and audited emergency access |
| Operations supervisor | Submit billable job charges/evidence; no access to customer financial registers |

Finance approvals apply to both customer invoices and vendor bills. A production rollout must add server-side rules for segregation of duties (preparer cannot approve their own document, unless explicitly allowed by written policy).

## Roles

| Role | Default access |
|---|---|
| Super admin | Workspace configuration, all modules, all departments |
| Management | Company-wide operations and reports |
| Department head | Department jobs, tasks, team and department reports |
| Supervisor | Assign and update department work |
| Employee | Assigned work and permitted department records |

Private direct messages are visible only to conversation participants. Administrative access to private message content should not be assumed; any exceptional compliance access requires an explicit company policy, legal review and a separately audited workflow.

## Data model

The first schema covers:
- organizations, profiles, departments, organization_members
- jobs, tasks, job_events
- job_charge_items, customer_invoices/lines, vendor_bills/lines, finance_payments, finance_approval_events, tally_sync_events
- conversations, conversation_members, messages, call_sessions
- documents, notifications, audit_logs

Next domain tables:
- vessels, vessel_calls, stevedoring_shifts, cargo_tallies
- warehouses, warehouse_locations, inventory_lots, stock_movements
- yards, yard_slots, container_visits, container_movements
- vehicles, drivers, trips, trip_stops, trip_documents, trip_expenses
- customs_declarations, customs_milestones, clearance_documents
- attendance_records, leave_requests

## Security baseline

- Supabase Auth for identity; disable public self-registration after controlled admin onboarding is ready.
- Every business row carries organization_id.
- Row Level Security enabled on all company data tables.
- Role and membership checks are performed in database policies, not only by hiding UI controls.
- Private Storage buckets; signed URLs with short expiry.
- HTTPS, MFA for privileged roles, session revocation, strong password policy.
- Audit important mutations; record actor, timestamp, entity and before/after state.
- No service-role keys or voice-provider secrets in frontend source.
- Backups encrypted, tested with restore drills, and retained under company policy.
- Employee data minimisation and retention policy.

## Delivery plan

### Milestone 0 — Foundation (this starter)
- React/Vite responsive shell and clickable preview.
- Core data model and RLS baseline SQL.
- Architecture and deployment notes.

### Milestone 1 — Production identity and workspace
- Supabase project configuration.
- Invite-only employee onboarding.
- Organization bootstrap and roles.
- Department master data.
- Connect dashboard to real PostgreSQL data.

### Milestone 2 — Jobs and task workflows
- Job create/edit/detail screens.
- Configurable job templates per operation type.
- Task assignment, due dates, blockers, evidence and timeline.
- Search, filters and notifications.

### Milestone 3 — Communication
- Realtime direct, department and job conversations.
- Attachments and voice messages.
- One-to-one voice calling via authenticated provider integration.

### Milestone 4 — Domain operations
- Customs, stevedoring, warehouse, yard and transport domain tables and screens.
- Migrate LR/customer/vehicle/driver workflows from existing fleet project.
- Import/export templates and operational reports.

### Milestone 5 — Finance & accounting integration
- Job-wise charge capture from customs, stevedoring, warehouse, yard and transport activities.
- Customer invoice and vendor bill registers, document attachments, GST-ready tax breakdowns and approval workflow.
- Receivables/payables ageing, payment allocation, partial payments and audit trail.
- Finance manager approval enforced by database functions/RLS; separation-of-duties checks.
- Provider-neutral accounting adapter contract and canonical invoice/bill payload.
- Identify accounting product/version and deployment model before selecting Tally, cloud API or file-exchange driver.
- Office connector agent, idempotent outbox, versioned ledger/tax/voucher mapping and reconciliation reports.
- Sandbox, shadow-mode and controlled pilot gates before enabling live posting.

### Milestone 6 — Hybrid operations and launch
- Office integration node, backup automation and printer/scanner support.
- PWA install, offline draft queue and sync conflict handling.
- Security review, user acceptance testing and employee training.

## Acceptance criteria for first production pilot

- 50–100 invited users can authenticate and see only authorized company data.
- Management can see job status by department and drill into a job timeline.
- Finance staff can prepare invoices and vendor bills linked to jobs; finance managers can approve/issue with immutable audit history.
- Receivables, payables and payments reconcile to invoice/bill balances; Accounting sync failures are visible and retryable; uncertain outcomes are checked before retry to prevent duplicate vouchers.
- Supervisors can assign tasks; employees can update tasks and record blockers.
- Direct and department chat are realtime and permission-checked.
- Documents are private and accessible only to authorized company members.
- All job/task updates are timestamped and attributed to an employee.
- Mobile PWA supports core operations without horizontal scrolling.
- Backup restore has been tested before operational go-live.


## Accounting integration decision (2026-12-04)

The company accounting software and version are **not yet known**. The implementation must remain provider-neutral until Finance confirms the exact product, version/build, deployment location, company books, voucher numbering policy and integration permissions. See `docs/ACCOUNTING-INTEGRATION-ADAPTER.md` and `integration/accounting-adapter/contract.md`. No live accounting connection or posting should be attempted before the discovery and sandbox gates are complete.
