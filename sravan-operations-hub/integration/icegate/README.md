# ICEGATE adapter workspace

This folder is the provider-specific integration boundary for ICEGATE. It is currently a design placeholder; it contains no live credentials, endpoint implementation or filing capability.

## Adapter layout (planned)

- `registry/`: registration and entitlement configuration
- `common/`: canonical transaction envelope, correlation IDs, validation results and event types
- `be-sb/`: BE/SB Open API adapter, only after eligibility and onboarding are confirmed
- `custodian/`: custodian API adapter, only for approved custodians and authorised stations/message types
- `scmtr/`: SCMTR Open API adapter, only after entitlement and current contract are confirmed
- `manual/`: controlled import/export and acknowledgement capture
- `tests/fixtures/`: synthetic, non-production payloads and redacted response fixtures

## Adapter contract

Every adapter should implement these logical operations:

| Operation | Purpose |
|---|---|
| `getCapabilities(connection)` | Return only verified enabled workflows, message types and environments |
| `validate(connection, transaction)` | Validate entitlement, station, schema version, required fields and mappings |
| `buildPayload(transaction)` | Build a version-pinned payload without changing the approved source transaction |
| `submit(connection, payload)` | Submit only through the documented, approved interface |
| `getStatus(connection, externalReference)` | Resolve an uncertain or pending submission where the official service supports it |
| `parseAcknowledgement(response)` | Normalize transport acceptance, business acknowledgement and final processing separately |

All operations must return correlation IDs and structured, redacted errors. Do not retry a submission with unknown outcome until status reconciliation has been attempted. No adapter may bypass ICEGATE authentication, CAPTCHA, signing, encryption or entitlement controls.

See `../../docs/ICEGATE-INTEGRATION-ARCHITECTURE.md` for the full design and onboarding gates.
