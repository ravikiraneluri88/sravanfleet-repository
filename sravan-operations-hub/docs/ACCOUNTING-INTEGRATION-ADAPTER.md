# Sravan Operations Hub — Accounting Integration Adapter

**Status:** Architecture specification; accounting product and version not yet identified.

## 1. Design decision

Build the Finance module against a **canonical accounting interface**, not directly against Tally. The portal must continue to work if the company uses Tally Prime, Tally ERP 9, another desktop package, a cloud accounting product, or a manual spreadsheet workflow.

The portal owns operational billing preparation and approval. The company's accounting package remains the authoritative book of accounts for posted vouchers, statutory ledger balances and tax/accounting reports. The connector moves approved data between the two systems and records the result.

Do not enable live posting, create ledger masters, or assign statutory invoice/voucher numbers until the installed product, version, company configuration and finance team's numbering policy are confirmed.

## 2. Logical architecture

```mermaid
flowchart LR
  OPS[Operations modules] --> CHARGES[Job charge register]
  CHARGES --> FIN[Finance: draft, review, approve]
  FIN --> OUTBOX[Approved transaction outbox]
  OUTBOX --> API[Accounting adapter interface]
  API --> AGENT[Office connector agent]
  AGENT --> ACCOUNTING[Company accounting software]
  ACCOUNTING --> AGENT
  AGENT --> INBOX[Sync results / imported balances]
  INBOX --> RECON[Reconciliation and exception queue]
  RECON --> FIN
```

### Trust boundaries

- Browser: authenticated user interface only. It never connects directly to the accounting application and never stores accounting credentials.
- Cloud: authorization, approved transaction outbox, mapping configuration, sync status, audit trail and reconciliation.
- Office connector: outbound-only connection to the cloud; local access to the accounting software over the office LAN or a vendor-supported API. It must not expose the accounting port to the public internet.
- Accounting software: system of record for posted accounting vouchers and official ledger balances.

## 3. Adapter contract

Each provider implements the same logical operations. Provider-specific formats (XML, REST, CSV or vendor SDK) stay inside the adapter.

| Operation | Purpose |
|---|---|
| `healthCheck` | Confirm provider reachable; return product name/version/company identity where available |
| `getCapabilities` | Declare supported voucher types, master lookup, import/export, payment status and tax fields |
| `listMasters` | Read ledger, group, tax and cost-centre masters; never auto-create without approval |
| `validateTransaction` | Validate required ledgers, tax fields, dates, totals and voucher configuration before posting |
| `exportApprovedDocument` | Send one approved invoice or vendor bill with a stable external reference |
| `getTransactionStatus` | Resolve whether a previously submitted external reference was accepted or posted |
| `importPayments` | Import receipts and payments with source voucher references |
| `importLedgerBalances` | Read balances for reconciliation and reporting |

A provider may declare an operation unsupported. The portal must show this clearly and offer an approved manual export/import route rather than silently skipping data.

## 4. Canonical transaction format

The portal's provider-neutral transaction envelope should include:

- `organization_id`, `document_id`, `document_kind` (`customer_invoice` or `vendor_bill`)
- `external_reference` (stable portal UUID; unique per company and document)
- `document_date`, `due_date`, currency and narration
- customer/vendor identity and mapped accounting ledger ID/name
- line items: description, quantity, unit, rate, taxable value, tax code/rate, tax amount, ledger/cost-centre allocation and job reference
- totals: taxable amount, tax breakup, round-off and grand total
- attachments metadata and source job/operational event references
- preparer, approver, approval timestamp and immutable payload hash

Never send an unapproved draft. The connector should store the exact payload hash and adapter response for every attempt.

## 5. Document lifecycle and numbering

1. Operations submits job charges with supporting evidence.
2. Finance staff creates a draft invoice or vendor bill.
3. Finance manager approves/rejects; self-approval is blocked by default.
4. Approval creates one immutable outbox item. Edits after approval require a controlled revision/reversal workflow.
5. Adapter validates mappings and accounting configuration.
6. Connector posts or exports the transaction. The accounting package returns its voucher identifier/number when available.
7. Portal stores the returned accounting reference and marks the item `synced` only after a confirmed acknowledgement.
8. Finance reconciles totals and exceptions. Payments and credit/debit adjustments are imported or recorded through a controlled process.

**Numbering rule:** keep a non-statutory portal reference (for example `SRV-DRAFT-...`) separate from the official accounting voucher/invoice number. The official number is assigned by the accounting system or according to a finance-approved numbering policy. Never assume the portal's local sequence is the statutory invoice sequence.

## 6. Reliability and duplicate prevention

- Use the portal document UUID as the idempotency key and external reference.
- Before retrying an uncertain request, query the provider by external reference or inspect its import status. Do not blindly post again after a timeout.
- Use exponential retry with a bounded retry count; validation errors go to an exception queue, not an endless retry loop.
- Keep immutable attempt records: request hash, attempt number, start/end time, provider response code, response summary and actor/system identity.
- Support pause/resume per company and per document type.
- Reconcile counts and totals by date, voucher type, ledger and job reference. A successful HTTP response alone is not proof that the voucher was posted.

## 7. Mapping and tax controls

Maintain explicit, versioned mappings for:

- Portal customer/vendor to accounting ledger
- Service/revenue and expense heads
- GST tax ledgers, tax rates and place-of-supply treatment
- Cost centres, departments, jobs and locations
- Voucher/document types and numbering series
- Units of measure and rounding rules

Unknown or ambiguous mappings must block posting and create an actionable exception. Do not automatically create ledgers or tax masters. GST treatment and invoice format must be approved by the company's finance owner/CA before production use.

## 8. Supported connection strategies

The discovery step decides which strategy applies:

1. **Local desktop accounting:** office connector agent talks to the software on the trusted LAN using a vendor-supported local interface. Connector initiates outbound HTTPS to the cloud.
2. **Cloud accounting/API:** cloud worker calls the provider API using a server-side secret store and least-privilege credentials; use webhooks where supported.
3. **File exchange:** generate a finance-approved import file and accept an acknowledgement/result file. This is the fallback when no safe API is available.
4. **Manual controlled mode:** export approved documents to a reviewable file and let finance staff post them. Portal records who exported and who confirmed the accounting reference.

For Tally, investigate the installed edition/version and its enabled integration interface before selecting a protocol. Do not assume a particular port, XML format, feature availability or licensing entitlement until verified on the company's actual installation.

## 9. Office connector agent requirements

- Run as a dedicated low-privilege OS service on a managed office PC/server or VM.
- Pair the device to one organization using a one-time enrollment token; rotate/revoke the token from admin settings.
- Outbound HTTPS only to the approved cloud endpoint; no inbound public listener.
- Restrict local accounting access to the required host/process and approved company data.
- Store local credentials/secrets in the OS credential store; never in source control or plain-text config.
- Encrypt local spool files; delete them after confirmed cloud acknowledgement according to retention policy.
- Log health, version, last heartbeat, queue depth and errors without logging passwords, full bank details or unnecessary personal data.
- Support signed updates, version pinning, health monitoring and remote disable/revoke.
- If the office internet fails, queue approved transactions locally with a bounded encrypted spool; never allow the local queue to become a second editable accounting database.

## 10. Reconciliation dashboard

Show separate counts and values for:

- Approved and awaiting sync
- Synced and confirmed in accounting software
- Failed validation (mapping/configuration issue)
- Retry scheduled / connector offline
- Outcome unknown (timeout; requires lookup before retry)
- Amount mismatch / missing voucher / duplicate reference
- Imported receipts/payments awaiting allocation

Finance staff can resolve mapping and data issues. Finance managers can authorize retry, manual confirmation, reversal or exclusion with a reason. Every override is audited.

## 11. Security and audit requirements

- Keep provider credentials in a server-side secret store or office OS credential store.
- Use TLS for cloud traffic and encrypt local spool files and backups.
- Restrict connector enrollment, mapping edits, manual confirmation and retry authorization by role.
- Keep an append-only audit trail for approval, payload hash, sync attempts, provider voucher ID, reconciliation and overrides.
- Do not expose service-role keys or provider credentials in the React app.
- Apply least privilege and test with a non-production accounting company first.

## 12. Product discovery checklist — required before selecting an adapter

Ask the finance team or accounting operator to confirm:

1. Exact software name and edition (Tally Prime, Tally.ERP 9, another desktop package, cloud accounting, or spreadsheet-only).
2. Version/build and license type, if known.
3. Whether it runs on one office computer, a local server, or a cloud account.
4. Number of company books/entities maintained in it.
5. Whether the operator can export a sample sales voucher, purchase voucher, ledger list and day book (with sensitive data masked).
6. Whether local/API integration is enabled and who administers it.
7. Whether invoices are currently numbered in the accounting software or another billing system.
8. Who owns GST configuration, ledger creation and approval of accounting mappings.
9. Whether finance wants two-way sync (including receipts/payments and ledger balances) or only approved invoice/bill export initially.

Do not request passwords, license keys, bank credentials or unmasked customer financial records during discovery.

## 13. Rollout gates

- **Gate A — identify:** confirm software, version, deployment location and finance owner.
- **Gate B — sandbox:** connect to a test company or use masked sample exports; verify capabilities and mappings.
- **Gate C — shadow mode:** produce export payloads and reconciliation reports without posting live vouchers.
- **Gate D — controlled pilot:** post a small, finance-approved set of test/low-risk documents; verify voucher references, tax values, numbering and duplicate handling.
- **Gate E — production:** enable only approved document types; monitor daily reconciliation and retain manual fallback.

Until Gate A is complete, use provider-neutral documents and controlled export files. Do not connect to or modify the live accounting company.
