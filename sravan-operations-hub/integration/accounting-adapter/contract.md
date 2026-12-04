# Provider-neutral accounting adapter contract

## TypeScript reference shape

```ts
export type AdapterResult<T> =
  | { status: "success"; data: T }
  | { status: "unsupported"; reason: string }
  | { status: "validation_error"; errors: Array<{ code: string; field?: string; message: string }> }
  | { status: "retryable_error"; code: string; message: string }
  | { status: "outcome_unknown"; externalReference: string; message: string };

export interface AccountingCapabilities {
  providerName: string;
  productVersion?: string;
  companyIdentity?: string;
  supportedDocumentKinds: Array<"customer_invoice" | "vendor_bill" | "receipt" | "payment">;
  canReadMasters: boolean;
  canPostVouchers: boolean;
  canImportPayments: boolean;
  canReadBalances: boolean;
  supportedTaxFields: string[];
}

export interface AccountingAdapter {
  healthCheck(): Promise<AdapterResult<{ online: boolean; version?: string; company?: string }>>;
  getCapabilities(): Promise<AdapterResult<AccountingCapabilities>>;
  listMasters(kind: "ledger" | "group" | "tax" | "cost_centre"): Promise<AdapterResult<unknown[]>>;
  validateTransaction(document: CanonicalAccountingDocument): Promise<AdapterResult<{ valid: true }>>;
  exportApprovedDocument(document: CanonicalAccountingDocument, idempotencyKey: string): Promise<AdapterResult<{ providerVoucherId?: string; voucherNumber?: string; state: "accepted" | "posted" }>>;
  getTransactionStatus(externalReference: string): Promise<AdapterResult<{ state: "not_found" | "accepted" | "posted" | "rejected"; providerVoucherId?: string; voucherNumber?: string }>>;
  importPayments(since: string): Promise<AdapterResult<unknown[]>>;
  importLedgerBalances(asOf: string): Promise<AdapterResult<unknown[]>>;
}

export interface CanonicalAccountingDocument {
  organizationId: string;
  documentId: string;
  externalReference: string;
  kind: "customer_invoice" | "vendor_bill";
  documentDate: string;
  dueDate?: string;
  currency: "INR";
  party: { portalPartyId: string; accountingLedgerId?: string; name: string; gstin?: string };
  lines: Array<{
    description: string;
    quantity: number;
    unit: string;
    rate: number;
    taxableValue: number;
    taxCode?: string;
    taxRate?: number;
    taxAmount: number;
    accountingLedgerId?: string;
    costCentreId?: string;
    jobReference?: string;
  }>;
  totals: { taxableValue: number; taxAmount: number; roundOff: number; grandTotal: number };
  narration?: string;
  approvedBy: string;
  approvedAt: string;
  payloadHash: string;
}
```

## Implementation rules

1. Keep this interface provider-neutral; never leak a provider's XML/JSON shape into the finance UI.
2. Adapter returns `outcome_unknown` on timeout if posting may have happened. The worker must call `getTransactionStatus` before another export attempt.
3. Use decimal-safe arithmetic (integer paise or decimal library) for money; do not use binary floating-point for persisted totals.
4. Compare provider-returned totals against the approved payload; mismatches become reconciliation exceptions.
5. Treat provider master IDs as external identifiers. Keep mapping history and do not overwrite historical document mappings when a ledger is renamed.
6. Store only masked provider responses in ordinary application logs; retain the minimum evidence needed for audit.
