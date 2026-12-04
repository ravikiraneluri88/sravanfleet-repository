import test from "node:test";
import assert from "node:assert/strict";
import { createLocalDraft, recordManualEvidence } from "../src/icegate.js";

test("local drafts link to jobs but cannot be mistaken for an ICEGATE submission", () => {
  const draft = createLocalDraft({
    id: "draft-1",
    jobId: "SRV-IMP-2026-0018",
    workflow: "be-sb",
    createdAt: "2026-12-04T08:00:00.000Z"
  });

  assert.equal(draft.status, "Draft");
  assert.equal(draft.apiSynced, false);
  assert.equal(draft.events[0].type, "draft_created");
  assert.match(draft.events[0].label, /nothing sent to ICEGATE/);
});

test("manual evidence requires a separate confirmer and all traceability fields", () => {
  const draft = createLocalDraft({ id: "draft-2", jobId: "job-2", workflow: "manual" });
  const details = {
    officialReference: "REF-123",
    operator: "Alex",
    confirmer: "Alex",
    evidenceName: "acknowledgement.pdf"
  };

  assert.throws(() => recordManualEvidence(draft, details), /different person/);
  assert.throws(
    () => recordManualEvidence(draft, { ...details, confirmer: "Casey", evidenceName: "" }),
    /evidence filename are required/
  );
});

test("manual reference is recorded without claiming API sync or customs clearance", () => {
  const draft = createLocalDraft({ id: "draft-3", jobId: "job-3", workflow: "scmtr" });
  const recorded = recordManualEvidence(draft, {
    officialReference: "REF-456",
    operator: "Alex",
    confirmer: "Casey",
    evidenceName: "response.pdf",
    recordedAt: "2026-12-04T08:30:00.000Z"
  });

  assert.equal(recorded.status, "Manual reference logged");
  assert.equal(recorded.apiSynced, false);
  assert.equal(recorded.events.length, 2);
  assert.match(recorded.events[1].label, /no customs outcome is inferred/);
  assert.equal(draft.events.length, 1);
});
