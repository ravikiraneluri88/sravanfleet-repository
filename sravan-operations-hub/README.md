# Sravan Operations Hub — Foundation Preview

This is the first implementation starter for Sravan Operations Hub, a hybrid-hosted internal operations platform for a customs handling, stevedoring, warehouse, container-yard and transport company.

## Included

- Responsive React/Vite application shell.
- Dashboard, job register, task board, department overview, messages, employee directory and module placeholders.
- Demo-only create-job and chat interactions.
- PostgreSQL/Supabase schema foundation with organization membership, roles and RLS policies.
- Implementation architecture and milestone plan.

## Run locally

Requirements: Node.js 20+.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite.

## Important status

The UI currently runs on sample data in browser memory. It is **not yet connected to a live company database**, and the chat/call interface is a preview only. Do not enter real employee, customer, customs or shipment information in this demo.

Before production:
1. Create a dedicated Supabase project.
2. Review and run `supabase/schema.sql` in a test project.
3. Complete organization bootstrap and invite-only onboarding.
4. Configure private storage and Realtime policies.
5. Connect the UI to authenticated queries and mutations.
6. Add voice-provider server functions and test access controls.
7. Complete security review and backup restore test.

## Employee profile preview

The employee directory supports preview-only profile creation and editing with a date of joining and requested department scope. Changes stay in page memory; department scope is not enforced by authentication or database policies. KYC uploads are disabled because this starter has no configured authenticated backend, private storage bucket or department-scoped file policies. Do not enter real employee or identity data.

## Existing fleet workspace

The current `sravanfleet` repository should be preserved. Migrate LR, customer, vehicle and driver workflows in controlled steps; do not overwrite the existing application until feature parity and data migration are tested.

See `docs/IMPLEMENTATION-ARCHITECTURE.md`.


## Finance module (v0.2 foundation)

The portal now includes a Finance & Billing preview for customer invoices and vendor bills, job-linked charge capture design, approval queue, receivables/payables overview, payment tracking model and provider-neutral accounting integration architecture (software/version not yet identified). The UI currently uses illustrative local demo records; it is not connected to a live database or accounting system.

Database roles added: `finance_staff` and `finance_manager`. Finance managers and super administrators are the approval authorities in the schema. Apply the updated `supabase/schema.sql` only to a reviewed development Supabase project; it extends the original foundation schema and is not a migration script for an unknown production database.


### Applying the finance database changes

- Fresh development database: use the complete updated `supabase/schema.sql` once.
- Existing database that already has the original Sravan Hub foundation tables: review and apply `supabase/finance_module.sql`.
- Do not apply both files to the same database. Take a backup and verify the existing schema before running any SQL.


### Accounting adapter architecture

The accounting integration is intentionally provider-neutral until Finance identifies the installed software and version. The design includes a canonical invoice/bill contract, secure office connector, idempotent posting, voucher/ledger mapping, reconciliation and a manual file-exchange fallback. No live posting is enabled. See `docs/ACCOUNTING-INTEGRATION-ADAPTER.md` and `integration/accounting-adapter/contract.md`.

## ICEGATE integration architecture

The portal includes an ICEGATE workspace for job-linked local drafts, workflow onboarding gates, an in-memory manual-reference log and an event timeline. This preview does not connect to ICEGATE, upload or persist evidence, or submit filings. No live credentials, registrations, API entitlements or endpoints are configured. Verify Sravan's registration-specific entitlements and current ICEGATE contracts before enabling any live exchange.

- [ICEGATE integration architecture](docs/ICEGATE-INTEGRATION-ARCHITECTURE.md)
- [ICEGATE adapter workspace](integration/icegate/README.md)

Run the focused preview checks with `node --test tests/icegate.test.js` from this project directory.

## LR Generation and Transport Movement module

A dedicated LR Generation block is specified separately from movement tracking. All cargo trips are tracked. Internal company vehicles on port-to-Sravan-warehouse/CFS routes are tracking-only and do not generate an LR. Outside/hired vehicles always require an LR; warehouse <-> factory/plant and CFS <-> factory/plant routes require an LR regardless of vehicle ownership. The server calculates and enforces this rule. See `docs/LR-AND-TRANSPORT-ARCHITECTURE.md`, `integration/transport/README.md` and the draft `supabase/transport_lr_module.sql` migration.


### Confirmed LR numbering policy

LRs use two independent sequential counters: a default system-generated series and a separately selected manual-exception series. Manual-series numbers are still allocated sequentially by the server (no free typing), require a reason and approval by someone other than the preparer, and never consume numbers from the system series. See `supabase/transport_lr_numbering_v2.sql` and the LR architecture document. Apply this migration only after `transport_lr_module.sql` in a backed-up development database; it has not been applied to a live company database.
