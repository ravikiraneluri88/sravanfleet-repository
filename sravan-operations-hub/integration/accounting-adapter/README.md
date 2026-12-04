# Accounting adapter — implementation contract

This directory reserves the implementation boundary for the provider-neutral accounting connector. No provider-specific driver is enabled because the company's accounting product/version is not yet known.

## Planned package boundary

```text
accounting-adapter/
  README.md
  contract.md             # canonical interface and transaction envelope
  providers/
    tally/                # add only after installed version is verified
    cloud-api/            # provider-specific REST/webhook driver
    file-exchange/        # controlled CSV/XML/Excel import/export driver
```

## Required behavior

- Accept approved canonical documents only.
- Validate mappings before posting.
- Use `document_id` as the idempotency key.
- Resolve uncertain outcomes before retrying.
- Return `accepted`, `posted`, `rejected`, `unknown` or `unsupported` distinctly.
- Persist provider references and reconciliation evidence.
- Never store accounting credentials in the browser or repository.

See `../../docs/ACCOUNTING-INTEGRATION-ADAPTER.md` for the complete architecture and rollout gates.
