export const ICEGATE_TRACKS = [
  {
    id: "be-sb",
    label: "BE/SB Open API",
    description: "Eligible trade-user JSON filing for Bills of Entry and Shipping Bills.",
    gate: "Verify ICEGATE ID eligibility, onboarding, schema version, and signing requirements."
  },
  {
    id: "custodian",
    label: "Custodian API",
    description: "Authorised custodian cargo, terminal, and message workflows.",
    gate: "Verify custodian approval, station codes, sender/receiver IDs, and message set."
  },
  {
    id: "scmtr",
    label: "SCMTR Open API",
    description: "Only the SCMTR message workflows enabled for a verified registration.",
    gate: "Confirm registration, current contract, sender identity, and supported message types."
  },
  {
    id: "file-exchange",
    label: "Approved file/message exchange",
    description: "A controlled fallback where the official API is unavailable.",
    gate: "Confirm the approved channel, format/version, acknowledgement process, and operator."
  },
  {
    id: "manual",
    label: "Manual controlled workflow",
    description: "Operator records an official reference and supporting evidence after portal work.",
    gate: "Require an authorised operator, a separate confirmer, and retained evidence."
  }
];

export function createLocalDraft({ id, jobId, workflow, createdAt = new Date().toISOString() }) {
  if (!id || !jobId || !workflow) {
    throw new Error("A draft requires an ID, a linked job, and a workflow.");
  }
  if (!ICEGATE_TRACKS.some(track => track.id === workflow)) {
    throw new Error("Choose a documented ICEGATE workflow.");
  }

  return {
    id,
    jobId,
    workflow,
    status: "Draft",
    channel: "Local preview",
    apiSynced: false,
    createdAt,
    officialReference: "",
    evidenceName: "",
    events: [{
      id: `${id}-created`,
      type: "draft_created",
      label: "Local draft created; nothing sent to ICEGATE.",
      actor: "Portal user",
      at: createdAt
    }]
  };
}

export function recordManualEvidence(
  transaction,
  { officialReference, operator, confirmer, evidenceName, recordedAt = new Date().toISOString() }
) {
  if (!transaction || transaction.status !== "Draft") {
    throw new Error("Manual evidence can only be recorded against a local draft.");
  }

  const reference = officialReference.trim();
  const maker = operator.trim();
  const checker = confirmer.trim();
  const evidence = evidenceName.trim();
  if (!reference || !maker || !checker || !evidence) {
    throw new Error("Reference, operator, confirmer, and evidence filename are required.");
  }
  if (maker.toLocaleLowerCase() === checker.toLocaleLowerCase()) {
    throw new Error("The confirmer must be a different person from the operator.");
  }

  return {
    ...transaction,
    status: "Manual reference logged",
    channel: "Manual",
    apiSynced: false,
    officialReference: reference,
    evidenceName: evidence,
    confirmedBy: checker,
    events: [
      ...transaction.events,
      {
        id: `${transaction.id}-manual-${recordedAt}`,
        type: "manual_reference_logged",
        label: `Manual reference ${reference} recorded; no customs outcome is inferred.`,
        actor: maker,
        at: recordedAt
      }
    ]
  };
}
