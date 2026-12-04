import React, { useMemo, useState } from "react";
import {
  AlertTriangle, ArrowUpRight, CheckCircle2, Clock3, FileCheck2, FileText,
  LockKeyhole, Plus, RefreshCw, ShieldCheck, Ship, Upload, X
} from "lucide-react";
import { createLocalDraft, ICEGATE_TRACKS, recordManualEvidence } from "./icegate.js";

const workflowLabel = id => ICEGATE_TRACKS.find(track => track.id === id)?.label ?? id;

function Icegate({ jobs, transactions, setTransactions }) {
  const [draftOpen, setDraftOpen] = useState(false);
  const [manualFor, setManualFor] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [draftForm, setDraftForm] = useState({ jobId: jobs[0]?.id ?? "", workflow: "be-sb" });
  const [manualForm, setManualForm] = useState({ officialReference: "", operator: "", confirmer: "", evidenceName: "" });
  const [notice, setNotice] = useState("");
  const selected = transactions.find(transaction => transaction.id === selectedId) ?? transactions[0];
  const selectedJob = selected && jobs.find(job => job.id === selected.jobId);
  const eventCount = useMemo(
    () => transactions.reduce((count, transaction) => count + transaction.events.length, 0),
    [transactions]
  );
  const draftCount = transactions.filter(transaction => transaction.status === "Draft").length;
  const manualCount = transactions.filter(transaction => transaction.status === "Manual reference logged").length;

  function createDraft(event) {
    event.preventDefault();
    const id = globalThis.crypto.randomUUID();
    const transaction = createLocalDraft({ ...draftForm, id });
    setTransactions(current => [transaction, ...current]);
    setSelectedId(id);
    setDraftOpen(false);
    setNotice("Local draft created. No ICEGATE request was sent.");
  }

  function saveManualEvidence(event) {
    event.preventDefault();
    const transaction = transactions.find(item => item.id === manualFor);
    try {
      const updated = recordManualEvidence(transaction, manualForm);
      setTransactions(current => current.map(item => item.id === updated.id ? updated : item));
      setManualFor("");
      setManualForm({ officialReference: "", operator: "", confirmer: "", evidenceName: "" });
      setNotice("Manual reference and filename logged in this page memory.");
    } catch (error) {
      setNotice(error.message);
    }
  }

  return <div className="icegate-page">
    <div className="page-heading">
      <div>
        <div className="eyebrow">CUSTOMS INTEGRATION</div>
        <h1>ICEGATE workspace</h1>
        <p>Link internal jobs to controlled customs workflows and their official evidence.</p>
      </div>
      <button className="btn primary" onClick={() => setDraftOpen(true)} disabled={!jobs.length}>
        <Plus size={17}/> Create local draft
      </button>
    </div>

    <div className="icegate-caution" role="status">
      <AlertTriangle size={20}/>
    <div><b>No ICEGATE connection is configured</b><span>This is an in-memory preview. Drafts are never submitted, and manual reference logs do not mean a filing was processed or cleared. Do not enter credentials or sensitive customs data here.</span></div>
      <span className="icegate-live-pill"><i/> Not connected</span>
    </div>

    {notice && <div className="icegate-notice" role="status"><CheckCircle2 size={16}/>{notice}<button className="icon-btn" aria-label="Dismiss message" onClick={() => setNotice("")}><X size={15}/></button></div>}

    <div className="metrics icegate-metrics">
      <div className="metric-card"><div className="metric-icon navy"><ShieldCheck size={19}/></div><div className="metric-label">Verified registrations</div><div className="metric-value">0</div><div className="metric-change">Setup and entitlement review required</div></div>
      <div className="metric-card"><div className="metric-icon amber"><FileText size={19}/></div><div className="metric-label">Local drafts</div><div className="metric-value">{draftCount}</div><div className="metric-change">Not validated or submitted</div></div>
      <div className="metric-card"><div className="metric-icon blue"><Upload size={19}/></div><div className="metric-label">Manual reference logs</div><div className="metric-value">{manualCount}</div><div className="metric-change">In-memory; lost when the page reloads</div></div>
      <div className="metric-card"><div className="metric-icon green"><Clock3 size={19}/></div><div className="metric-label">Timeline events</div><div className="metric-value">{eventCount}</div><div className="metric-change">Not an immutable server audit log</div></div>
    </div>

    <section className="panel icegate-tracks">
      <div className="panel-head"><div><h3>Registration and entitlement registry</h3><p>Connections remain unavailable until each registration and service is verified.</p></div><LockKeyhole size={19} color="#73849a"/></div>
      <div className="icegate-track-grid">{ICEGATE_TRACKS.map(track=><article className="icegate-track" key={track.id}>
        <div className="icegate-track-heading"><div className="icegate-track-icon"><Ship size={17}/></div><span className="muted-tag">Not configured</span></div>
        <h4>{track.label}</h4><p>{track.description}</p><small><b>Activation gate</b>{track.gate}</small>
      </article>)}</div>
      <div className="icegate-security-note"><LockKeyhole size={16}/><span>Credentials, signing keys and certificates must live in an approved secret store or hardened connector, never in this browser UI.</span></div>
    </section>

    <div className="icegate-lower-grid">
      <section className="panel icegate-register">
        <div className="panel-head"><div><h3>Job-linked customs transactions</h3><p>Local drafts and manually recorded evidence; no API exchange is active.</p></div><button className="text-btn" onClick={() => setDraftOpen(true)}>New draft <ArrowUpRight size={15}/></button></div>
        {transactions.length ? <div className="icegate-table-wrap"><table className="full-table"><thead><tr><th>TRANSACTION</th><th>JOB</th><th>WORKFLOW</th><th>STATUS</th><th>ACTION</th></tr></thead><tbody>
          {transactions.map(transaction => {
            const job = jobs.find(item => item.id === transaction.jobId);
            return <tr key={transaction.id} className={selected?.id === transaction.id ? "selected" : ""}>
              <td><b className="job-id">{transaction.id.slice(0, 13)}</b><small>{new Date(transaction.createdAt).toLocaleString()}</small></td>
              <td><b>{job?.id ?? transaction.jobId}</b><small>{job?.title ?? "Job no longer available"}</small></td>
              <td>{workflowLabel(transaction.workflow)}<small>{transaction.channel}</small></td>
              <td><span className={`icegate-status ${transaction.status === "Draft" ? "draft" : "manual"}`}>{transaction.status === "Draft" ? "Draft · not sent" : "Manual reference · no clearance implied"}</span></td>
              <td><div className="icegate-row-actions"><button className="finance-action" onClick={() => setSelectedId(transaction.id)}>Timeline</button>{transaction.status === "Draft" && <button className="finance-action" onClick={() => {setManualFor(transaction.id);setSelectedId(transaction.id)}}>Log manual reference</button>}</div></td>
            </tr>;
          })}
        </tbody></table></div> : <div className="icegate-empty"><FileCheck2 size={24}/><b>No customs transactions yet</b><span>Create a local draft linked to a portal job. It will not be sent to ICEGATE.</span></div>}
      </section>

      <section className="panel icegate-timeline">
        <div className="panel-head"><div><h3>Job timeline</h3><p>{selectedJob ? `${selectedJob.id} · ${selectedJob.title}` : "Choose a transaction to review its events."}</p></div><RefreshCw size={17} color="#73849a"/></div>
        {selected ? <><div className="icegate-selected-reference"><span>{selected.id}</span><b>{selected.status}</b></div><div className="icegate-event-list">{selected.events.map(event=><div className="icegate-event" key={event.id}><i/><div><b>{event.label}</b><span>{event.actor} · {new Date(event.at).toLocaleString()}</span></div></div>)}</div>{selected.officialReference && <div className="icegate-evidence"><b>Official reference</b><span>{selected.officialReference}</span><b>Evidence filename</b><span>{selected.evidenceName}</span><small>Filename only; the file itself was not uploaded or retained.</small></div>}</> : <div className="icegate-empty compact"><Clock3 size={22}/><span>Transaction events will appear here.</span></div>}
      </section>
    </div>

    <section className="icegate-next-steps">
      <div><ShieldCheck size={18}/><b>Before enabling live exchange</b></div>
      <span>Verify each legal entity, registration role, ICEGATE ID, station/site mapping, API entitlement, current contract/schema, UAT access, and named maker-checker approvers.</span>
      <a href="https://www.icegate.gov.in/advisories/integrate-with-icegate-on-api%27s" target="_blank" rel="noreferrer">Review current ICEGATE advisory <ArrowUpRight size={14}/></a>
    </section>

    {draftOpen && <div className="modal-backdrop" onMouseDown={event => {if (event.target === event.currentTarget) setDraftOpen(false)}}>
      <form className="modal icegate-modal" onSubmit={createDraft}>
        <div className="modal-head"><div><span className="eyebrow">ICEGATE WORKSPACE</span><h2>Create a local draft</h2></div><button type="button" className="icon-btn" onClick={() => setDraftOpen(false)} aria-label="Close"><X/></button></div>
        <label>Linked portal job<select required value={draftForm.jobId} onChange={event => setDraftForm(current => ({...current, jobId: event.target.value}))}>{jobs.map(job=><option key={job.id} value={job.id}>{job.id} · {job.title}</option>)}</select></label>
        <label>Intended workflow<select required value={draftForm.workflow} onChange={event => setDraftForm(current => ({...current, workflow: event.target.value}))}>{ICEGATE_TRACKS.map(track=><option key={track.id} value={track.id}>{track.label}</option>)}</select></label>
        <p className="icegate-form-warning"><LockKeyhole size={15}/>No payload, credentials, or message is created or sent. This local preview only links a draft to a job.</p>
        <div className="modal-foot"><button type="button" className="btn secondary" onClick={() => setDraftOpen(false)}>Cancel</button><button className="btn primary"><Plus size={16}/> Create draft</button></div>
      </form>
    </div>}

    {manualFor && <div className="modal-backdrop" onMouseDown={event => {if (event.target === event.currentTarget) setManualFor("")}}>
      <form className="modal icegate-modal" onSubmit={saveManualEvidence}>
        <div className="modal-head"><div><span className="eyebrow">CONTROLLED MANUAL WORKFLOW</span><h2>Record official reference</h2></div><button type="button" className="icon-btn" onClick={() => setManualFor("")} aria-label="Close"><X/></button></div>
        <p className="icegate-form-warning"><AlertTriangle size={15}/>This records an operator-reported reference only. Names are not authenticated or role-checked here; it does not submit a filing or confirm customs processing or clearance.</p>
        <label>Official ICEGATE reference<input required value={manualForm.officialReference} onChange={event => setManualForm(current => ({...current, officialReference: event.target.value}))}/></label>
        <div className="form-grid"><label>Operator<input required value={manualForm.operator} onChange={event => setManualForm(current => ({...current, operator: event.target.value}))}/></label><label>Separate confirmer<input required value={manualForm.confirmer} onChange={event => setManualForm(current => ({...current, confirmer: event.target.value}))}/></label></div>
        <label>Evidence filename (not uploaded)<input required value={manualForm.evidenceName} onChange={event => setManualForm(current => ({...current, evidenceName: event.target.value}))} placeholder="Enter the approved evidence filename"/></label>
        <p className="icegate-form-warning"><Upload size={15}/>The file itself is not uploaded or retained; this preview records the filename in page memory only and loses it on reload.</p>
        <div className="modal-foot"><button type="button" className="btn secondary" onClick={() => setManualFor("")}>Cancel</button><button className="btn primary"><CheckCircle2 size={16}/> Log manual reference</button></div>
      </form>
    </div>}
  </div>;
}

export default Icegate;
