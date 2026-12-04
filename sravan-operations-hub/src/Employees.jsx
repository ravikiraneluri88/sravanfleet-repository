import React, { useMemo, useState } from "react";
import {
  CalendarDays, FileText, LockKeyhole, MessageCircle, Pencil, Phone,
  Plus, Search, ShieldAlert, Users, X
} from "lucide-react";
import { createEmployeeProfile, updateEmployeeProfile } from "./employees.js";

const emptyForm = { name: "", role: "", department: "", dateOfJoining: "" };

function Employees({ employees, setEmployees, departmentOptions }) {
  const [query, setQuery] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("All departments");
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [notice, setNotice] = useState("");

  const visibleEmployees = useMemo(() => employees.filter(employee => {
    const matchesQuery = [employee.name, employee.role, employee.dept].join(" ").toLowerCase().includes(query.toLowerCase());
    return matchesQuery && (departmentFilter === "All departments" || employee.dept === departmentFilter);
  }), [employees, query, departmentFilter]);

  function openCreateForm() {
    setEditingId("");
    setForm({ ...emptyForm, department: departmentOptions[0] ?? "" });
    setFormOpen(true);
  }

  function openEditForm(employee) {
    setEditingId(employee.id);
    setForm({
      name: employee.name,
      role: employee.role,
      department: employee.dept,
      dateOfJoining: employee.dateOfJoining
    });
    setFormOpen(true);
  }

  function saveProfile(event) {
    event.preventDefault();
    try {
      if (editingId) {
        const existing = employees.find(employee => employee.id === editingId);
        const updated = updateEmployeeProfile(existing, form);
        setEmployees(current => current.map(employee => employee.id === editingId ? updated : employee));
        setNotice("Profile updated in this page preview only; department access is not enforced.");
      } else {
        const created = createEmployeeProfile({ ...form, id: globalThis.crypto.randomUUID() });
        setEmployees(current => [created, ...current]);
        setNotice("Profile added to this page preview only; department access is not enforced.");
      }
      setFormOpen(false);
    } catch (error) {
      setNotice(error.message);
    }
  }

  return <div className="employees-page">
    <div className="page-heading">
      <div>
        <div className="eyebrow">PEOPLE & ACCESS</div>
        <h1>Employee directory</h1>
        <p>Create profiles with joining dates and requested department scope.</p>
      </div>
      <button className="btn primary" onClick={openCreateForm}><Plus size={17}/> Add employee</button>
    </div>

    <div className="employee-security-notice" role="status">
      <ShieldAlert size={20}/>
      <div>
        <b>Preview only — changes stay in this page's memory</b>
        <span>Department scope below is descriptive, not an access-control policy. KYC uploads are disabled because authenticated backend enforcement and private storage are not configured. Do not enter real employee or identity data here.</span>
      </div>
    </div>

    {notice && <div className="employee-notice" role="status">{notice}<button type="button" className="icon-btn" aria-label="Dismiss message" onClick={() => setNotice("")}><X size={15}/></button></div>}

    <div className="employee-directory-toolbar">
      <div className="search-box"><Search size={17}/><input aria-label="Search employees" placeholder="Search name, role, or department..." value={query} onChange={event => setQuery(event.target.value)}/></div>
      <select aria-label="Filter by department" className="filter-select" value={departmentFilter} onChange={event => setDepartmentFilter(event.target.value)}>
        <option>All departments</option>
        {departmentOptions.map(department => <option key={department}>{department}</option>)}
      </select>
    </div>

    {visibleEmployees.length ? <div className="employee-grid">{visibleEmployees.map(employee => <article className="panel employee-card" key={employee.id}>
      <div className="employee-top">
        <div className="avatar avatar-blue big">{employee.initials}</div>
        <span className={`presence-label ${employee.presence.toLowerCase()}`}><i/>{employee.presence}</span>
      </div>
      <h3>{employee.name}</h3>
      <p>{employee.role}</p>
      <div className="employee-dept">{employee.dept}</div>
      <div className="employee-profile-details">
        <div><CalendarDays size={14}/><span><b>Date of joining</b>{employee.dateOfJoining || "Not set"}</span></div>
        <div><Users size={14}/><span><b>Requested department scope</b>{employee.requestedDepartmentScope || employee.dept} only · not enforced</span></div>
      </div>
      <div className="employee-kyc-unavailable"><LockKeyhole size={15}/><span><b>KYC documents not stored</b>Private storage setup required</span></div>
      <div className="employee-actions">
        <button className="btn secondary" onClick={() => openEditForm(employee)}><Pencil size={14}/> Edit profile</button>
        <button className="btn secondary" disabled aria-label={`Message ${employee.name}`}><MessageCircle size={15}/> Message</button>
        <button className="icon-btn" disabled aria-label={`Call ${employee.name}`}><Phone size={17}/></button>
      </div>
    </article>)}</div> : <div className="panel employee-empty"><Users size={25}/><b>No employees match this view.</b><span>Clear the search or choose a different department.</span></div>}

    {formOpen && <div className="modal-backdrop" onMouseDown={event => {if (event.target === event.currentTarget) setFormOpen(false)}}>
      <form className="modal employee-modal" onSubmit={saveProfile}>
        <div className="modal-head">
          <div><span className="eyebrow">PEOPLE & ACCESS</span><h2>{editingId ? "Edit employee profile" : "Create employee profile"}</h2></div>
          <button type="button" className="icon-btn" onClick={() => setFormOpen(false)} aria-label="Close"><X/></button>
        </div>
        <label>Employee name<input required autoComplete="off" value={form.name} onChange={event => setForm(current => ({ ...current, name: event.target.value }))}/></label>
        <label>Role / designation<input required autoComplete="off" value={form.role} onChange={event => setForm(current => ({ ...current, role: event.target.value }))}/></label>
        <div className="form-grid">
          <label>Department<select required value={form.department} onChange={event => setForm(current => ({ ...current, department: event.target.value }))}>{departmentOptions.map(department => <option key={department}>{department}</option>)}</select></label>
          <label>Date of joining<input required type="date" value={form.dateOfJoining} onChange={event => setForm(current => ({ ...current, dateOfJoining: event.target.value }))}/></label>
        </div>
        <div className="employee-access-preview">
          <Users size={16}/><span><b>Requested portal scope: {form.department || "Select a department"} only</b>Department-level access is not enforced until authenticated server-side authorization is configured.</span>
        </div>
        <fieldset className="employee-kyc-block" disabled>
          <legend><FileText size={15}/> KYC documents</legend>
          <label>Upload KYC file<input type="file" disabled aria-describedby="employee-kyc-blocker"/></label>
          <small id="employee-kyc-blocker">Uploads are disabled. This workspace has no configured authenticated backend, private storage bucket, or department-scoped file policies.</small>
        </fieldset>
        <p className="employee-form-note">Profile changes are held in page memory only and disappear on reload. No KYC file is selected or stored.</p>
        <div className="modal-foot">
          <button type="button" className="btn secondary" onClick={() => setFormOpen(false)}>Cancel</button>
          <button className="btn primary"><Plus size={16}/>{editingId ? "Save preview changes" : "Add to preview"}</button>
        </div>
      </form>
    </div>}
  </div>;
}

export default Employees;
