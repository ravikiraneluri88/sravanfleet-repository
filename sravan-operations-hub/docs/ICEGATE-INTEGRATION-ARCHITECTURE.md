# Sravan Operations Hub — ICEGATE Integration Architecture

**Status:** Design specification; no live ICEGATE credentials, registrations, API entitlements or endpoints have been configured.

## 1. Design decision

Sravan reports that it operates with multiple ICEGATE registration roles. The portal will therefore use **one ICEGATE integration service with isolated role-specific adapters and credentials**. Each connection is tied to a verified legal entity, ICEGATE ID, registration/role, location or customs station where applicable, and the exact API entitlement approved by ICEGATE.

A role selected in the portal is not proof of an entitlement. Before enabling a workflow, the administrator must verify the registration certificate/approval, ICEGATE profile, sender/receiver identifiers, location mapping and current ICEGATE onboarding requirements.

The portal remains the operational system of record for Sravan jobs and internal tasks. ICEGATE remains authoritative for filing acknowledgements, customs messages and official status. Never represent a local draft or an HTTP acceptance response as customs clearance.

## 2. Official integration tracks to evaluate

Implement each as a separate adapter. Exact API availability and eligibility must be checked against the current ICEGATE contract and Sravan's approved registration.

| Track | Intended workflow | Gate before activation |
|---|---|---|
| BE/SB Open API | Eligible trade-user JSON filing for Bills of Entry / Shipping Bills | Confirm eligible ICEGATE ID, API key/onboarding, schema version and signing/encryption requirements |
| Custodian API | Authorised custodian message exchange and cargo/terminal processes | Confirm custodian approval, client credentials, sender/receiver identifiers, site codes and supported message set |
| SCMTR Open API | Eligible SCMTR filing / message workflows | Confirm registration, current contract version, message type, sender identity and environment |
| Existing file/message exchange | Approved legacy message or file exchange where API is unavailable | Confirm ICEGATE-approved channel, format/version, acknowledgement handling and operating procedure |
| Manual controlled workflow | Upload/download and operator confirmation for unsupported or unavailable services | Assign authorised operator, evidence and mandatory audit trail |

Reference documents to re-check before implementation:
- ICEGATE “Integrate with ICEGATE on APIs” advisory index: https://www.icegate.gov.in/advisories/integrate-with-icegate-on-api%27s
- BE/SB Open API contract/advisory: https://www.icegate.gov.in/guidelines/integrate-with-icegate-on-apis/contract-document-besb-open-api-filing-advisory
- Custodian API specification: https://www.icegate.gov.in/guidelines/integrate-with-icegate-on-apis/api-specification-custodians
- Message filing guidelines: https://www.icegate.gov.in/guidelines/electronic-filing/message-filing-guidelines

API contracts and message schemas change. Pin the exact approved contract and schema version per connection; do not copy endpoint URLs, cryptographic parameters or message fields from old examples into production code without validating the current contract.

## 3. Logical architecture

```mermaid
flowchart TB
  USERS[Customs / Yard / Warehouse / Transport users] --> HUB[Sravan Operations Hub]
  HUB --> JOB[Shared job and shipment record]
  JOB --> ORCH[ICEGATE workflow orchestrator]
  ORCH --> ROUTER[Entitlement and role router]
  ROUTER --> BE[BE/SB Open API adapter]
  ROUTER --> CUST[Custodian API adapter]
  ROUTER --> SCMTR[SCMTR adapter]
  ROUTER --> MANUAL[Controlled manual/file workflow]
  BE --> GW[Secure integration gateway / office connector]
  CUST --> GW
  SCMTR --> GW
  MANUAL --> INBOX[Evidence and acknowledgement inbox]
  GW <--> ICE[Official ICEGATE services]
  ICE --> GW
  GW --> INBOX
  INBOX --> JOB
  INBOX --> AUDIT[Immutable audit and event history]
  JOB --> DASH[Operations dashboards and alerts]
```

## 4. Registration and entitlement registry

Create an administrator-only registry. A single company may have multiple ICEGATE identities or registrations; keep them separate rather than merging credentials.

Each connection record should contain:
- Internal connection ID and organisation/legal-entity ID
- Display name and verified registration role (e.g. Customs Broker, Custodian, Carrier/Shipping Agent, Importer/Exporter, or other verified role)
- ICEGATE ID / sender ID as required by the approved contract (store encrypted or tokenised where possible; never display secrets)
- Registration/certificate reference, validity dates and verification status
- Approved customs station / port / terminal / location codes and site mapping
- Enabled API track and allowed message/document types
- ICEGATE environment (test/UAT/production), contract version and schema version
- Credential reference in a secret manager; credential owner and rotation date
- Onboarding evidence, approver, approval date and last entitlement review
- Connection health, last successful exchange and suspension state

Do not store ICEGATE passwords, private signing keys, API secrets or certificates in browser local storage, source control, ordinary database text columns or application logs. Secret material belongs in a managed secret store or a hardened office connector credential store, with access restricted to the integration service.

## 5. Shared job and shipment model

A single internal job can have several linked customs transactions. Do not create a separate job per ICEGATE role.

Core records:
- `jobs`: internal job/customer reference, service type, location, owner department and operational status
- `shipments`: import/export direction, vessel/voyage where relevant, cargo/container references and party references
- `customs_cases`: job/shipment link, procedure (import/export/transhipment/custodian movement/SCMTR etc.), responsible team and case status
- `icegate_connections`: verified role-specific registrations and entitlements
- `icegate_transactions`: one filing/message/query transaction with a stable portal UUID and connection reference
- `icegate_transaction_events`: append-only lifecycle and acknowledgement events
- `icegate_documents`: manifest/filing payload metadata, acknowledgements, error reports and supporting documents
- `icegate_mappings`: versioned mapping of internal locations, codes, parties, message types and identifiers
- `icegate_sync_attempts`: request hash, attempt, timestamps, response code, correlation ID and redacted response summary

Every transaction must carry `organization_id`, `job_id`, `shipment_id` where applicable, `connection_id`, `workflow_type`, `message_type`, `external_reference`, schema version, created_by and approval metadata.

## 6. Transaction lifecycle

Use an explicit state machine. Suggested states:

`draft -> validation_pending -> validated -> approval_pending -> approved -> queued -> submitted -> acknowledged -> processed -> completed`

Exception states:
`validation_failed`, `rejected`, `submission_failed`, `outcome_unknown`, `amendment_required`, `cancelled`, `superseded`.

Rules:
1. Drafts are editable only by permitted roles.
2. Validation checks required fields, master mappings, registration entitlement, station/location and schema version.
3. High-impact submissions require a second-person approval according to company policy.
4. Approval freezes the exact payload and records a cryptographic hash.
5. The adapter submits only through the approved ICEGATE track for that connection.
6. A transport-level success or “accepted for processing” response is not the same as final processing or clearance.
7. Subsequent ICEGATE acknowledgements, errors and status messages update the transaction event history; never overwrite prior events.
8. Amendments create a new linked version/transaction; retain the original submission and acknowledgement.
9. On timeout, mark `outcome_unknown`; query/reconcile before retrying. Never blindly resend a customs filing.

## 7. Workflow examples

### A. Customs broker / trade-user workflow
- Customs team opens a job and selects the verified connection that is entitled for the required filing.
- Prepare BE/SB data in a versioned internal form.
- Validate against the currently approved ICEGATE JSON schema and required supporting documents.
- Obtain approval, submit via BE/SB adapter, capture acknowledgement and later processing response.
- Link filing number/reference and all subsequent messages to the job.

### B. Custodian workflow
- Yard/warehouse team records cargo arrival, receipt, storage, movement or release event.
- System checks that the selected custodian connection is authorised for that station and message type.
- Build the exact custodian message using the pinned ICEGATE specification and internal location/container mapping.
- Submit through custodian adapter or approved exchange channel.
- Record acknowledgement, rejection and follow-up message; reconcile the portal movement against the physical gate/yard event.

### C. SCMTR workflow
- Identify the shipment and the SCMTR message required by the approved process.
- Select a connection with verified SCMTR entitlement and supported message type.
- Validate against the current SCMTR API contract/schema version.
- Submit only after required approvals; link response and subsequent updates to the same shipment/job.

### D. Manual fallback
- If no authorised API is available, produce a controlled export or checklist for an authorised operator.
- Operator completes the official portal process independently.
- Another permitted user records the official reference and uploads acknowledgement/error evidence.
- Mark as manually confirmed, never as API-synced. Keep operator, confirmer, time and evidence in the audit trail.

## 8. Security and compliance controls

- No CAPTCHA bypass, browser scraping, session-cookie reuse, credential sharing or undocumented endpoints.
- No storing or proxying a user's digital-signature private key. Signing must follow ICEGATE's approved method and the organisation's key-custody policy.
- Separate credentials and permissions for each legal entity/registration/environment.
- Use least-privilege service identities and outbound TLS connections; no public inbound listener on the office connector.
- Apply maker-checker approval to sensitive filings and configuration changes.
- Encrypt secrets and sensitive payloads at rest and in transit; redact personal, financial and credential data from logs.
- Restrict documents by department, job assignment and registration scope. Management visibility must not grant filing authority.
- Keep immutable audit events for payload hash, actor, approver, connection, schema version, submission, acknowledgements and manual overrides.
- Define retention, backup, incident response, credential revocation and periodic entitlement review with the company's compliance owner.

## 9. Operations dashboard

Create an ICEGATE workspace with:
- Role/registration connection health and expiry/renewal alerts
- Drafts awaiting validation or approval
- Ready-to-submit transactions by department and location
- Submitted / acknowledged / processed / rejected counts
- Outcome-unknown items requiring reconciliation
- Error queue grouped by schema, entitlement, mapping and ICEGATE response
- Manual fallback items awaiting official reference/evidence
- Job-level timeline showing customs events alongside yard, warehouse and transport events

A user sees only connections and jobs allowed by their role. A connection's status is visible to administrators and authorised operators; secret values are never shown.

## 10. Delivery phases

**Phase 0 — registration discovery:** inventory each legal entity, registration role, ICEGATE ID (masked in working notes), location/site, active services, API entitlement and nominated owner. Obtain current official onboarding documents and confirm test/UAT availability.

**Phase 1 — read-only foundation:** build registry, job linking, manual evidence inbox, event timeline, audit and dashboard. No live submission.

**Phase 2 — first authorised adapter:** select the highest-value workflow only after the registration and API entitlement are verified. Implement schema validation, sandbox/UAT, acknowledgement handling and reconciliation.

**Phase 3 — custodian and SCMTR tracks:** add only the message types and stations actually authorised for Sravan. Run each through independent acceptance tests.

**Phase 4 — controlled production:** enable one registration and one message type at a time; maker-checker approval, daily reconciliation and immediate disable/revoke switch.

## 11. Acceptance criteria

- Multiple registrations can be configured without sharing credentials or mixing permissions.
- A job can link to several customs transactions from different authorised connections.
- An unauthorised role, station, message type or environment is blocked before submission.
- Every submission is traceable to the exact approver, connection, schema version and payload hash.
- Acknowledgement and later processing status are distinct states.
- Timeout recovery does not create duplicate filings.
- Manual fallback is auditable and clearly distinguished from API exchange.
- No live credentials or actual customs filings are required for local development tests.

## 12. Information required from Sravan before live connection

Collect this securely from the authorised compliance/ICEGATE administrator; do not paste passwords or secrets into ChatGPT or source code:

1. Legal entity name(s) and each registration role held.
2. For each role: whether it has its own ICEGATE ID, registration/certificate reference and validity.
3. Customs stations, ports, terminals, CFS/ICD locations and site codes used.
4. Which activities Sravan performs under each registration (filing, custodian messages, SCMTR, e-seal, status/enquiry, or other).
5. Which API services have been formally enabled and whether UAT credentials/onboarding are available.
6. Current exchange mode for each activity (API, MFTP/RES, file exchange, portal/manual).
7. Named internal owner and maker/checker approvers for each workflow.

Do not assume every activity is available to every registration. Verify all entitlements with ICEGATE before implementation.
