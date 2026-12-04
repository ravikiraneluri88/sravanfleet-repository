# LR Generation & Transport Movement Architecture

## Operating rule supplied by Sravan

Sravan needs a dedicated **LR Generation** block, linked to Transport, Jobs, Container Yard, Warehouse and Finance.

1. Company-owned/internal vehicles moving cargo from port to a Sravan warehouse or CFS are tracked as internal movements and **do not generate an LR**.
2. Movements using outside/hired vehicles require an LR.
3. Movements between a warehouse and a factory/plant, in either direction, require an LR.
4. Movements between a CFS and a factory/plant, in either direction, require an LR.

The rule is based on both vehicle ownership and route. The server must calculate and enforce `lr_required`; the browser must never be trusted to decide that an LR can be skipped. If a route is not covered by the above rules, send it to an authorised transport supervisor for classification rather than silently treating it as LR-free.

## Separate product areas

- **Movement Tracking:** every dispatch, including internal no-LR trips.
- **LR Generation:** only for movements where the rule requires an LR.
- **Trip Execution:** vehicle, driver, route, dispatch, arrival, unloading and proof of delivery.

The movement record is the common parent. An LR is an optional linked legal/transport document, not the movement itself. This ensures no-LR internal movements still have a full operational trail.

## Movement lifecycle

`planned -> vehicle_assigned -> dispatched -> in_transit -> arrived -> unloaded -> closed`

Exception states: `delayed`, `held`, `cancelled`. Record each transition as an append-only movement event with actor, timestamp, location/source and optional note/attachment. GPS can be added later through a provider adapter; manual status updates and timestamped check-ins must work without GPS.

## LR lifecycle

`draft -> generated -> issued -> in_transit -> delivered -> closed`

Exception states: `cancelled`, `void`. Never recycle an issued LR number. Corrections should create a version/cancellation trail according to company policy and applicable law. Keep a configurable series per organisation, branch and financial year; do not hard-code a statutory format until Sravan confirms its existing LR book/numbering rules.

## Required LR data (configurable)

- Unique LR number and issue date/time
- Consignor and consignee names/addresses/GSTIN where applicable
- Dispatch and delivery locations
- Vehicle number, vehicle ownership class, driver name/mobile
- Job/customer reference, cargo description, packages/quantity/weight and UOM
- Freight/charge terms and declared amounts only where relevant to Sravan's process
- E-way bill number/validity where applicable, invoice/challan reference
- Prepared by, authorised issuer, recipient acknowledgement and delivery/POD evidence

Do not make every field mandatory until Accounts/Operations confirms the company's actual LR template and legal requirements. Do not assume an LR replaces an e-way bill or other statutory document.

## User workflow

1. Dispatcher opens a job or creates a movement.
2. Selects origin, destination, vehicle and ownership (`company` or `outside/hired`).
3. System evaluates the route/ownership rule and displays **LR required** or **Internal tracking only** with the reason.
4. For an LR-required movement, block dispatch completion until an authorised user generates/issues the LR, unless a supervisor records an audited exception.
5. For internal port-to-warehouse/CFS company-vehicle movements, allow dispatch with no LR, but require vehicle, driver, cargo/job reference, origin, destination and movement timestamps.
6. Track trip events and capture POD/unloading evidence. Close the movement and pass charge data to Finance where relevant.

## Permissions and audit

- Transport staff: create movements, assign vehicles/drivers, update trip events.
- LR issuer: prepare and issue LRs; separate permission from ordinary dispatcher access.
- Transport supervisor/management: approve exceptions, cancel/void under policy, manage numbering series.
- Finance: read issued LR and charge references; no editing of transport facts.
- All issue, number allocation, edits after issue, cancellation and exception actions are audited.

## Integration boundaries

- ICEGATE: associate customs/job/container references where available; do not assume ICEGATE creates the LR.
- e-Way Bill: keep a separate reference/status integration, to be designed after confirming the company's authorised access and process.
- Finance/Tally adapter: export approved freight and transport charges, not LR numbering logic.
- Fleet/GPS: vehicle location is optional enrichment; the transport movement remains the system of record.

## Data migration and safety

The supplied SQL is a **development migration draft**. Review it against the deployed schema and existing `sravanfleet` records before applying. It creates a separate vehicle registry and movement/LR tables so it does not overwrite legacy LR data. Map/import old LR numbers with their original dates and source IDs; do not regenerate them. Test route classification, duplicate submissions, numbering concurrency, access controls and backups before production.


## LR numbering policy — confirmed by Sravan

Two independent sequential numbering series are required:

- **System series:** the normal default. The server allocates the next number automatically.
- **Manual series:** selected only for rare exceptions. Despite the label “manual”, staff do not type a free-form number; the server allocates the next number from a separate manual counter.

Both counters are independent and sequential within organisation, branch and financial year. Example formats are `SRV/2026-27/00001` and `MLR/2026-27/00001`; prefixes, padding and branch scope are configurable by an authorised administrator. A manual LR never consumes or changes a system-series number. Numbers are never edited, reused or recycled after allocation, including cancelled/voided documents.

A manual-series LR requires a reason and approval by an authorised supervisor/manager other than the preparer before it can be issued. The audit record must retain the preparer, approver, timestamps, reason and status history. If a number is allocated and the LR is abandoned, it remains consumed.

The database migration `supabase/transport_lr_numbering_v2.sql` adds independent counters and atomic row-lock allocation. Apply it only after `transport_lr_module.sql`, in a backed-up development database. Provision both series for each branch/financial year before creating LRs. The current migration uses `MAIN` as the default branch; branch selection must be wired server-side before multi-branch production use.
