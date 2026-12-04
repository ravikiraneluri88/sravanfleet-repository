import React, { useMemo, useState } from "react";
import Icegate from "./Icegate.jsx";
import Employees from "./Employees.jsx";
import "./icegate.css";
import "./employees.css";
import {
  Activity, Anchor, ArrowDownRight, ArrowUpRight, Bell, Boxes, BriefcaseBusiness,
  Check, CheckCircle2, ChevronDown, CircleHelp, ClipboardList, Clock3, FileText,
  LayoutDashboard, Menu, MessageCircle, MoreHorizontal, Plus, Search, Send,
  Settings, ShieldCheck, Truck, Users, Warehouse, X, Phone, Paperclip, Filter,
  CircleAlert, Ship, PackageCheck, Building2, CalendarDays, Wallet, Receipt,
  FilePlus2, ArrowDownLeft, ArrowUpRight as ArrowUpRightIcon
} from "lucide-react";

const initialJobs = [
  { id:"SRV-IMP-2026-0018", title:"Import clearance — machinery", customer:"Eastern Industrial Co.", type:"Import", dept:"Customs", container:"TGHU 482190-3", status:"In progress", owner:"S. Prakash", due:"Today, 4:30 PM", priority:"High" },
  { id:"SRV-EXP-2026-0017", title:"Export documentation — rice", customer:"Blue Coast Exports", type:"Export", dept:"Customs", container:"FCIU 771205-1", status:"Pending", owner:"M. Lakshmi", due:"Today, 5:00 PM", priority:"Normal" },
  { id:"SRV-TRN-2026-0016", title:"CFS to warehouse movement", customer:"Harbour Trading", type:"Transport", dept:"Transport", container:"CMAU 203918-6", status:"In progress", owner:"R. Ramesh", due:"Today, 2:00 PM", priority:"High" },
  { id:"SRV-YRD-2026-0015", title:"Container gate-in and positioning", customer:"Coastal Metals", type:"Yard", dept:"Container Yard", container:"MSCU 882140-0", status:"Completed", owner:"V. Suresh", due:"Completed 10:42 AM", priority:"Normal" },
  { id:"SRV-WHS-2026-0014", title:"Cargo receipt and tally", customer:"Eastern Industrial Co.", type:"Warehouse", dept:"Warehouse", container:"Loose cargo", status:"Blocked", owner:"P. Rao", due:"Awaiting tally sheet", priority:"Urgent" },
  { id:"SRV-STV-2026-0013", title:"Vessel discharge — MV Ocean Star", customer:"Port Bulk Logistics", type:"Stevedoring", dept:"Stevedoring", container:"Bulk cargo", status:"In progress", owner:"K. Naidu", due:"Shift ends 6:00 PM", priority:"Normal" }
];

const tasks = [
  {title:"Upload Bill of Entry assessment copy",job:"SRV-IMP-2026-0018",dept:"Customs",owner:"S. Prakash",status:"In progress",due:"4:30 PM"},
  {title:"Confirm vehicle placement at CFS",job:"SRV-TRN-2026-0016",dept:"Transport",owner:"R. Ramesh",status:"Pending",due:"2:00 PM"},
  {title:"Resolve cargo tally discrepancy",job:"SRV-WHS-2026-0014",dept:"Warehouse",owner:"P. Rao",status:"Blocked",due:"Overdue"},
  {title:"Share gate-out confirmation",job:"SRV-YRD-2026-0015",dept:"Container Yard",owner:"V. Suresh",status:"Completed",due:"Done"}
];

const people = [
  {name:"S. Prakash",role:"Customs Executive",dept:"Customs",presence:"Online",initials:"SP"},
  {name:"M. Lakshmi",role:"Documentation Executive",dept:"Customs",presence:"Online",initials:"ML"},
  {name:"R. Ramesh",role:"Transport Supervisor",dept:"Transport",presence:"Busy",initials:"RR"},
  {name:"V. Suresh",role:"Yard Supervisor",dept:"Container Yard",presence:"Online",initials:"VS"},
  {name:"P. Rao",role:"Warehouse Supervisor",dept:"Warehouse",presence:"Away",initials:"PR"},
  {name:"K. Naidu",role:"Stevedoring Supervisor",dept:"Stevedoring",presence:"Online",initials:"KN"}
];

const initialFinanceRecords = [
  {id:"INV-2026-0041",kind:"Customer invoice",party:"Eastern Industrial Co.",job:"SRV-IMP-2026-0018",description:"Import clearance and documentation",amount:68440,tax:12319.2,status:"Pending finance approval",date:"04 Dec 2026",due:"11 Dec 2026"},
  {id:"INV-2026-0040",kind:"Customer invoice",party:"Harbour Trading",job:"SRV-TRN-2026-0016",description:"CFS transportation and handling",amount:42000,tax:7560,status:"Issued",date:"03 Dec 2026",due:"10 Dec 2026"},
  {id:"VB-2026-0019",kind:"Vendor bill",party:"Coastal Road Carriers",job:"SRV-TRN-2026-0016",description:"Hired vehicle trip expense",amount:18500,tax:3330,status:"Under finance review",date:"04 Dec 2026",due:"09 Dec 2026"},
  {id:"INV-2026-0039",kind:"Customer invoice",party:"Coastal Metals",job:"SRV-YRD-2026-0015",description:"Container yard handling",amount:27500,tax:4950,status:"Paid",date:"02 Dec 2026",due:"03 Dec 2026"},
  {id:"VB-2026-0018",kind:"Vendor bill",party:"Port Labour Services",job:"SRV-STV-2026-0013",description:"Stevedoring labour charges",amount:32000,tax:0,status:"Approved",date:"02 Dec 2026",due:"08 Dec 2026"}
];

const departments = [
  {name:"Customs",icon:FileText,active:18,done:12,pending:4,delayed:2},
  {name:"Stevedoring",icon:Anchor,active:9,done:6,pending:2,delayed:1},
  {name:"Warehouse",icon:Warehouse,active:14,done:9,pending:3,delayed:2},
  {name:"Container Yard",icon:Boxes,active:21,done:15,pending:5,delayed:1},
  {name:"Transport",icon:Truck,active:26,done:18,pending:6,delayed:2}
];

function Status({value}) {
  const cls = value === "Completed" ? "green" : value === "In progress" ? "blue" : value === "Blocked" ? "red" : "amber";
  return <span className={`status ${cls}`}><i />{value}</span>;
}

function App() {
  const [page,setPage] = useState("Overview");
  const [jobs,setJobs] = useState(initialJobs);
  const [query,setQuery] = useState("");
  const [filter,setFilter] = useState("All");
  const [showNew,setShowNew] = useState(false);
  const [mobileNav,setMobileNav] = useState(false);
  const [chatText,setChatText] = useState("");
  const [messages,setMessages] = useState([
    {by:"R. Ramesh",text:"Vehicle TN 31 AB 4821 has reached the CFS. Waiting for loading confirmation.",time:"10:32 AM",mine:false},
    {by:"You",text:"Please update the trip once the container is loaded.",time:"10:35 AM",mine:true},
    {by:"S. Prakash",text:"Customs release copy uploaded to the job documents.",time:"10:41 AM",mine:false}
  ]);
  const [form,setForm] = useState({title:"",customer:"",dept:"Customs",container:"",owner:"",priority:"Normal"});
  const [notice,setNotice] = useState("");
  const [financeRecords,setFinanceRecords] = useState(initialFinanceRecords);
  const [icegateTransactions,setIcegateTransactions] = useState([]);
  const [employeeProfiles,setEmployeeProfiles] = useState(()=>people.map(person=>({...person,dateOfJoining:"",requestedDepartmentScope:person.dept})));
  const [financeTab,setFinanceTab] = useState("All records");
  const [financeFormOpen,setFinanceFormOpen] = useState(false);
  const [financeForm,setFinanceForm] = useState({kind:"Customer invoice",party:"",job:"",description:"",amount:"",tax:"18",due:""});
  const filteredJobs = useMemo(()=>jobs.filter(j=>{
    const q=query.toLowerCase();
    const matches = [j.id,j.title,j.customer,j.container,j.owner,j.dept].join(" ").toLowerCase().includes(q);
    return matches && (filter==="All" || j.status===filter);
  }),[jobs,query,filter]);

  const navGroups = [
    {label:"WORKSPACE",items:[["Overview",LayoutDashboard],["Jobs & operations",BriefcaseBusiness],["Task board",ClipboardList],["Departments",Building2]]},
    {label:"CUSTOMS INTEGRATION",items:[["ICEGATE",Ship]]},
    {label:"FINANCIAL CONTROL",items:[["Finance & billing",Wallet]]},
    {label:"COMMUNICATION",items:[["Messages",MessageCircle],["Employees",Users]]},
    {label:"MANAGEMENT",items:[["Documents",FileText],["Reports",Activity],["Settings",Settings]]}
  ];

  function createJob(e) {
    e.preventDefault();
    if(!form.title.trim()) return;
    const id=`SRV-${form.dept==="Transport"?"TRN":form.dept==="Customs"?"IMP":form.dept==="Warehouse"?"WHS":form.dept==="Container Yard"?"YRD":"STV"}-2026-${String(jobs.length+19).padStart(4,"0")}`;
    setJobs([{id,title:form.title,customer:form.customer||"Internal job",type:form.dept,dept:form.dept,container:form.container||"Not assigned",status:"Pending",owner:form.owner||"Unassigned",due:"Not scheduled",priority:form.priority},...jobs]);
    setShowNew(false); setForm({title:"",customer:"",dept:"Customs",container:"",owner:"",priority:"Normal"}); setPage("Jobs & operations");
    setNotice("New job created in this preview workspace.");
    setTimeout(()=>setNotice(""),3500);
  }
  function sendMessage(e) {
    e.preventDefault(); if(!chatText.trim()) return;
    setMessages([...messages,{by:"You",text:chatText,time:"Now",mine:true}]); setChatText("");
  }

  return <div className="app-shell">
    <aside className={`sidebar ${mobileNav?"open":""}`}>
      <div className="brand"><div className="brand-mark"><Anchor size={22}/></div><div><b>SRAVAN</b><span>OPERATIONS HUB</span></div><button className="mobile-close" onClick={()=>setMobileNav(false)}><X size={18}/></button></div>
      <div className="workspace-switch"><div className="company-avatar">SS</div><div><b>Sravan Shipping</b><small>Company workspace</small></div><ChevronDown size={15}/></div>
      <nav>{navGroups.map(group=><div className="nav-group" key={group.label}><div className="nav-label">{group.label}</div>{group.items.map(([label,Icon])=><button key={label} className={`nav-item ${page===label?"active":""}`} onClick={()=>{setPage(label);setMobileNav(false)}}><Icon size={18}/><span>{label}</span>{label==="Messages"&&<em>3</em>}</button>)}</div>)}</nav>
      <div className="sidebar-bottom"><div className="help-card"><CircleHelp size={18}/><div><b>Need help?</b><small>View user guide</small></div></div><div className="profile"><div className="avatar avatar-navy">RK</div><div><b>Portal Admin</b><small>Super administrator</small></div><MoreHorizontal size={18}/></div></div>
    </aside>

    <main className="main-area">
      <header className="topbar"><div className="top-left"><button className="menu-btn" onClick={()=>setMobileNav(true)}><Menu/></button><div className="breadcrumb">Workspace <span>/</span> <b>{page}</b></div></div><div className="top-actions"><div className="system-live"><i/> All systems operational</div><button className="icon-btn" aria-label="Notifications"><Bell size={19}/><i/></button><div className="top-avatar">RK</div></div></header>

      <div className="page-content">
        {page==="Overview" && <Dashboard jobs={jobs} setPage={setPage} setShowNew={setShowNew}/>}
        {page==="Jobs & operations" && <Jobs jobs={filteredJobs} query={query} setQuery={setQuery} filter={filter} setFilter={setFilter} setShowNew={setShowNew}/>}
        {page==="Task board" && <Tasks/>}
        {page==="Departments" && <Departments/>}
        {page==="Messages" && <Messages messages={messages} chatText={chatText} setChatText={setChatText} sendMessage={sendMessage}/>}
        {page==="Employees" && <Employees employees={employeeProfiles} setEmployees={setEmployeeProfiles} departmentOptions={departments.map(department=>department.name)}/>}
        {page==="Finance & billing" && <Finance records={financeRecords} setRecords={setFinanceRecords} tab={financeTab} setTab={setFinanceTab} formOpen={financeFormOpen} setFormOpen={setFinanceFormOpen} form={financeForm} setForm={setFinanceForm}/> }
        {page==="ICEGATE" && <Icegate jobs={jobs} transactions={icegateTransactions} setTransactions={setIcegateTransactions}/>}
        {page==="Documents" && <Placeholder title="Document centre" desc="A secure home for customs documents, LR copies, e-Way Bills, invoices, cargo photos and delivery proofs." icon={FileText}/>}
        {page==="Reports" && <Placeholder title="Reports & analytics" desc="Department performance, job ageing, container movement, trip productivity and daily operations reports." icon={Activity}/>}
        {page==="Settings" && <Placeholder title="Workspace settings" desc="Manage departments, user roles, access policies, office integrations and company preferences." icon={Settings}/>}
      </div>
    </main>

    {showNew && <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setShowNew(false)}}><form className="modal" onSubmit={createJob}><div className="modal-head"><div><span className="eyebrow">OPERATIONS</span><h2>Create a new job</h2></div><button type="button" className="icon-btn" onClick={()=>setShowNew(false)}><X/></button></div><label>Job title<input required value={form.title} onChange={e=>setForm({...form,title:e.target.value})} placeholder="e.g. Import clearance — machinery"/></label><div className="form-grid"><label>Department<select value={form.dept} onChange={e=>setForm({...form,dept:e.target.value})}>{["Customs","Stevedoring","Warehouse","Container Yard","Transport"].map(x=><option>{x}</option>)}</select></label><label>Priority<select value={form.priority} onChange={e=>setForm({...form,priority:e.target.value})}>{["Normal","High","Urgent"].map(x=><option>{x}</option>)}</select></label></div><label>Customer / internal reference<input value={form.customer} onChange={e=>setForm({...form,customer:e.target.value})} placeholder="Customer or internal reference"/></label><div className="form-grid"><label>Container / cargo reference<input value={form.container} onChange={e=>setForm({...form,container:e.target.value})} placeholder="Container number"/></label><label>Assigned employee<input value={form.owner} onChange={e=>setForm({...form,owner:e.target.value})} placeholder="Employee name"/></label></div><div className="modal-foot"><button type="button" className="btn secondary" onClick={()=>setShowNew(false)}>Cancel</button><button className="btn primary"><Plus size={16}/> Create job</button></div><p className="demo-note">Preview only: this job is stored in the current browser session, not yet in the company database.</p></form></div>}
    {notice&&<div className="toast"><CheckCircle2 size={17}/>{notice}</div>}
    <div className="build-ribbon">FOUNDATION PREVIEW <span>·</span> Sample data</div>
  </div>;
}

function PageHeading({eyebrow,title,desc,action}) {
  return <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{desc}</p></div>{action}</div>;
}
function Dashboard({jobs,setPage,setShowNew}) {
  const completed=jobs.filter(j=>j.status==="Completed").length;
  const progress=jobs.filter(j=>j.status==="In progress").length;
  const pending=jobs.filter(j=>j.status==="Pending"||j.status==="Blocked").length;
  return <>
    <PageHeading eyebrow="FRIDAY, 04 DECEMBER 2026" title="Good morning, Admin" desc="Here’s what’s happening across your operations today." action={<button className="btn primary" onClick={()=>setShowNew(true)}><Plus size={17}/> Create job</button>}/>
    <div className="welcome-strip"><div className="welcome-icon"><Activity size={21}/></div><div><b>Operations control centre</b><span>Monitor customs, stevedoring, warehouses, container yards and transportation from one place.</span></div><span className="strip-tag"><i/> Live workspace preview</span></div>
    <div className="metrics">
      <Metric label="Active jobs" value={jobs.length} change="Across all departments" icon={BriefcaseBusiness} tone="navy"/>
      <Metric label="In progress" value={progress} change="Currently being worked on" icon={Activity} tone="blue"/>
      <Metric label="Completed" value={completed} change="Finished jobs" icon={CheckCircle2} tone="green"/>
      <Metric label="Needs attention" value={pending} change="Pending or blocked" icon={CircleAlert} tone="amber"/>
    </div>
    <div className="dashboard-grid">
      <section className="panel jobs-panel"><div className="panel-head"><div><h3>Recent operations</h3><p>Latest job updates across the company</p></div><button className="text-btn" onClick={()=>setPage("Jobs & operations")}>View all jobs <ArrowUpRight size={15}/></button></div><div className="table-wrap"><table><thead><tr><th>JOB / DESCRIPTION</th><th>DEPARTMENT</th><th>ASSIGNED TO</th><th>STATUS</th></tr></thead><tbody>{jobs.slice(0,5).map(j=><tr key={j.id}><td><b>{j.title}</b><small>{j.id} · {j.customer}</small></td><td>{j.dept}</td><td>{j.owner}</td><td><Status value={j.status}/></td></tr>)}</tbody></table></div></section>
      <section className="panel department-panel"><div className="panel-head"><div><h3>Department overview</h3><p>Workload snapshot</p></div><button className="more-btn"><MoreHorizontal/></button></div><div className="dept-list">{departments.map(d=><div className="dept-row" key={d.name}><div className="dept-icon"><d.icon size={17}/></div><div className="dept-main"><b>{d.name}</b><small>{d.active} active jobs</small></div><div className="dept-numbers"><b>{d.done}</b><small>done</small></div><div className="mini-track"><i style={{width:`${d.done/d.active*100}%`}}/></div></div>)}</div><button className="panel-link" onClick={()=>setPage("Departments")}>Open department workspaces <ArrowUpRight size={15}/></button></section>
    </div>
    <div className="lower-grid"><section className="panel"><div className="panel-head"><div><h3>Priority tasks</h3><p>Items requiring follow-up</p></div><button className="text-btn" onClick={()=>setPage("Task board")}>Task board <ArrowUpRight size={15}/></button></div><div className="task-list">{tasks.slice(0,3).map((t,i)=><div className="task-row" key={i}><div className={`task-check ${t.status==="Completed"?"checked":""}`}>{t.status==="Completed"&&<Check size={13}/>}</div><div className="task-copy"><b>{t.title}</b><small>{t.job} · {t.owner}</small></div><Status value={t.status}/></div>)}</div></section><section className="panel activity-panel"><div className="panel-head"><div><h3>Recent activity</h3><p>Latest updates from your teams</p></div></div><div className="activity-list"><ActivityItem initials="SP" color="blue" title="S. Prakash" text="uploaded a customs release document" time="10:41 AM"/><ActivityItem initials="RR" color="green" title="R. Ramesh" text="updated vehicle arrival at CFS" time="10:32 AM"/><ActivityItem initials="VS" color="amber" title="V. Suresh" text="completed container gate-in" time="10:18 AM"/></div></section></div>
  </>;
}
function Metric({label,value,change,icon:Icon,tone}){return <div className="metric-card"><div className={`metric-icon ${tone}`}><Icon size={19}/></div><div className="metric-label">{label}</div><div className="metric-value">{value}</div><div className="metric-change">{change}</div></div>}
function ActivityItem({initials,color,title,text,time}){return <div className="activity-item"><div className={`avatar avatar-${color}`}>{initials}</div><div><b>{title}</b> {text}<small>{time}</small></div></div>}

function Jobs({jobs,query,setQuery,filter,setFilter,setShowNew}){
  return <><PageHeading eyebrow="OPERATIONS WORKSPACE" title="Jobs & operations" desc="Create, assign and track work across every department." action={<button className="btn primary" onClick={()=>setShowNew(true)}><Plus size={17}/> Create job</button>}/><div className="panel"><div className="toolbar"><div className="search-box"><Search size={17}/><input placeholder="Search job, container, customer or employee..." value={query} onChange={e=>setQuery(e.target.value)}/></div><select className="filter-select" value={filter} onChange={e=>setFilter(e.target.value)}>{["All","Pending","In progress","Completed","Blocked"].map(x=><option>{x}</option>)}</select><button className="btn secondary"><Filter size={16}/> Filters</button></div><div className="table-wrap"><table className="full-table"><thead><tr><th>JOB REFERENCE</th><th>JOB / CUSTOMER</th><th>DEPARTMENT</th><th>CONTAINER / CARGO</th><th>OWNER</th><th>DUE / UPDATE</th><th>STATUS</th></tr></thead><tbody>{jobs.map(j=><tr key={j.id}><td><b className="job-id">{j.id}</b><small>{j.type}</small></td><td><b>{j.title}</b><small>{j.customer}</small></td><td>{j.dept}</td><td>{j.container}</td><td>{j.owner}</td><td>{j.due}</td><td><Status value={j.status}/></td></tr>)}</tbody></table>{jobs.length===0&&<div className="empty-state">No jobs match your search.</div>}</div></div></>;
}
function Tasks(){return <><PageHeading eyebrow="WORK MANAGEMENT" title="Task board" desc="See assignments, ownership and deadlines in one place." action={<button className="btn primary"><Plus size={17}/> New task</button>}/><div className="kanban">{["Pending","In progress","Blocked","Completed"].map(status=><div className="kanban-col"><div className="kanban-head"><b>{status}</b><span>{tasks.filter(t=>t.status===status).length}</span></div>{tasks.filter(t=>t.status===status).map(t=><div className="kanban-card"><small>{t.job}</small><b>{t.title}</b><div className="kanban-meta"><span>{t.dept}</span><span>{t.due}</span></div><div className="kanban-owner"><div className="avatar avatar-blue">{t.owner.split(" ").map(x=>x[0]).join("")}</div>{t.owner}</div></div>)}</div>)}</div></>}
function Departments(){return <><PageHeading eyebrow="ORGANISATION" title="Department workspaces" desc="A shared view of workload, completion and exceptions."/><div className="department-cards">{departments.map(d=><div className="panel department-card"><div className="dept-card-top"><div className="dept-icon large"><d.icon size={21}/></div><span className="muted-tag">Department</span></div><h3>{d.name}</h3><p>{d.active} active jobs across the department</p><div className="dept-stats"><div><b>{d.done}</b><small>Completed</small></div><div><b>{d.pending}</b><small>Pending</small></div><div><b>{d.delayed}</b><small>Delayed</small></div></div><div className="progress-track"><i style={{width:`${d.done/d.active*100}%`}}/></div><button className="panel-link">Open workspace <ArrowUpRight size={15}/></button></div>)}</div></>}
function Messages({messages,chatText,setChatText,sendMessage}){return <><PageHeading eyebrow="COMMUNICATION CENTRE" title="Messages & calls" desc="Company announcements, department conversations and individual messages." action={<button className="btn secondary"><Phone size={16}/> Start voice call</button>}/><div className="chat-layout"><aside className="chat-people"><div className="chat-search"><Search size={16}/><input placeholder="Find a conversation"/></div><div className="chat-section-label">DIRECT MESSAGES</div>{people.map((p,i)=><div className={`person-row ${i===0?"selected":""}`}><div className="avatar avatar-blue">{p.initials}</div><div className="person-info"><b>{p.name}</b><small>{p.role}</small></div><i className={`presence ${p.presence.toLowerCase()}`}/></div>)}</aside><section className="chat-main"><div className="chat-header"><div className="avatar avatar-blue">SP</div><div><b>S. Prakash</b><small><i className="presence online"/> Customs Executive · Online</small></div><div className="chat-header-actions"><button className="icon-btn"><Phone size={18}/></button><button className="icon-btn"><MoreHorizontal size={19}/></button></div></div><div className="chat-context"><FileText size={15}/> Related job: <b>SRV-IMP-2026-0018</b><span>Open job ↗</span></div><div className="message-stream"><div className="day-divider">TODAY</div>{messages.map((m,i)=><div className={`message-row ${m.mine?"mine":""}`}><div className="message-bubble"><small>{m.by}</small><p>{m.text}</p><time>{m.time}</time></div></div>)}</div><form className="message-compose" onSubmit={sendMessage}><button type="button" className="icon-btn"><Paperclip size={18}/></button><input value={chatText} onChange={e=>setChatText(e.target.value)} placeholder="Write a message..."/><button type="button" className="icon-btn"><Activity size={18}/></button><button className="send-btn"><Send size={17}/></button></form><div className="demo-note chat-note">Messaging is a local UI preview. Live delivery and calls require authenticated backend setup.</div></section></div></>}
function Finance({records,setRecords,tab,setTab,formOpen,setFormOpen,form,setForm}){
  const [query,setQuery]=useState("");
  const [notice,setNotice]=useState("");
  const money=n=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(n||0);
  const filtered=records.filter(r=>(tab==="All records"||r.kind===tab)&&[r.id,r.party,r.job,r.description,r.status].join(" ").toLowerCase().includes(query.toLowerCase()));
  const customer=records.filter(r=>r.kind==="Customer invoice");
  const vendor=records.filter(r=>r.kind==="Vendor bill");
  const toApprove=records.filter(r=>["Pending finance approval","Under finance review"].includes(r.status));
  const receivable=customer.filter(r=>!(["Paid"].includes(r.status))).reduce((a,r)=>a+r.amount+r.tax,0);
  const payable=vendor.filter(r=>r.status!=="Paid").reduce((a,r)=>a+r.amount+r.tax,0);
  function createRecord(e){e.preventDefault();const amount=Number(form.amount);if(!form.party.trim()||!amount)return;const tax=amount*Number(form.tax||0)/100;const isInvoice=form.kind==="Customer invoice";const id=`${isInvoice?"INV":"VB"}-2026-${String(records.length+42).padStart(4,"0")}`;setRecords([{id,kind:form.kind,party:form.party,job:form.job||"Unlinked",description:form.description||"Service / expense",amount,tax,status:isInvoice?"Pending finance approval":"Under finance review",date:"04 Dec 2026",due:form.due||"Not set"},...records]);setFormOpen(false);setForm({kind:"Customer invoice",party:"",job:"",description:"",amount:"",tax:"18",due:""});setNotice(`${id} created and sent to the finance approval queue.`);setTimeout(()=>setNotice(""),3500);}
  function updateStatus(id,status){setRecords(records.map(r=>r.id===id?{...r,status}:r));setNotice(`${id} marked ${status.toLowerCase()}.`);setTimeout(()=>setNotice(""),3000);}
  const badgeClass=s=>s==="Paid"||s==="Approved"?"green":s==="Issued"?"blue":s.includes("approval")||s.includes("review")?"amber":"red";
  return <>
    <PageHeading eyebrow="FINANCIAL CONTROL" title="Finance & billing" desc="Customer invoices, vendor bills, job-wise costs, approvals and payment follow-up." action={<><button className="btn secondary" onClick={()=>{setForm({...form,kind:"Vendor bill"});setFormOpen(true)}}><FilePlus2 size={16}/> Record vendor bill</button><button className="btn primary" onClick={()=>{setForm({...form,kind:"Customer invoice"});setFormOpen(true)}}><Plus size={17}/> Create customer invoice</button></>}/>
    <div className="demo-note">Sample finance records shown for layout testing only. Live invoice numbering, tax calculation, approval and Tally sync are not connected yet.</div>
    {notice&&<div className="finance-notice"><CheckCircle2 size={16}/>{notice}</div>}
    <div className="metrics finance-metrics">
      <Metric label="Awaiting finance approval" value={toApprove.length} change="Invoices and bills to review" icon={Clock3} tone="amber"/>
      <Metric label="Customer receivables" value={money(receivable)} change="Unpaid invoice value incl. tax" icon={ArrowDownLeft} tone="blue"/>
      <Metric label="Vendor payables" value={money(payable)} change="Unsettled vendor bills incl. tax" icon={ArrowUpRightIcon} tone="amber"/>
      <Metric label="Records tracked" value={records.length} change="Customer and vendor documents" icon={Receipt} tone="green"/>
    </div>
    <div className="finance-workflow panel"><div><span className="eyebrow">JOB-TO-CASH / PROCURE-TO-PAY</span><h3>Every operational job has a financial trail</h3><p>Completed work can be flagged for billing; finance verifies quantities, rates and proof before approving and issuing documents.</p></div><div className="finance-steps"><span>Work completed</span><b>→</b><span>Finance review</span><b>→</b><span>Approve</span><b>→</b><span>Issue / pay</span></div></div>
    <section className="panel finance-records"><div className="panel-head"><div><h3>Billing register</h3><p>Customer invoices and supplier bills linked to operational jobs</p></div><span className="muted-tag">Finance team workspace</span></div><div className="toolbar"><div className="search-box"><Search size={17}/><input placeholder="Search invoice, party, job reference..." value={query} onChange={e=>setQuery(e.target.value)}/></div><select className="filter-select" value={tab} onChange={e=>setTab(e.target.value)}>{["All records","Customer invoice","Vendor bill"].map(x=><option key={x}>{x}</option>)}</select></div><div className="table-wrap"><table className="full-table"><thead><tr><th>DOCUMENT</th><th>CUSTOMER / VENDOR</th><th>LINKED JOB</th><th>BASE AMOUNT</th><th>TAX</th><th>TOTAL</th><th>STATUS</th><th>ACTION</th></tr></thead><tbody>{filtered.map(r=><tr key={r.id}><td><b className="job-id">{r.id}</b><small>{r.kind} · {r.date}</small></td><td><b>{r.party}</b><small>{r.description}</small></td><td>{r.job}</td><td>{money(r.amount)}</td><td>{money(r.tax)}</td><td><b>{money(r.amount+r.tax)}</b></td><td><span className={`status ${badgeClass(r.status)}`}><i/>{r.status}</span></td><td>{["Pending finance approval","Under finance review"].includes(r.status)?<button className="finance-action" onClick={()=>updateStatus(r.id,"Approved")}>Approve</button>:r.status==="Approved"&&r.kind==="Customer invoice"?<button className="finance-action" onClick={()=>updateStatus(r.id,"Issued")}>Issue invoice</button>:((r.status==="Issued")||(r.status==="Approved"&&r.kind==="Vendor bill"))?<button className="finance-action" onClick={()=>updateStatus(r.id,"Paid")}>Mark paid</button>:<span className="muted-tag">—</span>}</td></tr>)}</tbody></table>{filtered.length===0&&<div className="empty-state">No finance records match this view.</div>}</div></section>
    <div className="finance-bottom-grid"><section className="panel"><div className="panel-head"><div><h3>Approval queue</h3><p>Finance department action required</p></div><span className="count-pill">{toApprove.length}</span></div>{toApprove.length?toApprove.map(r=><div className="finance-queue-row" key={r.id}><div className="queue-icon"><Receipt size={17}/></div><div className="queue-copy"><b>{r.party}</b><small>{r.id} · {r.job} · {money(r.amount+r.tax)}</small></div><button className="finance-action" onClick={()=>updateStatus(r.id,"Approved")}>Review & approve</button></div>):<div className="empty-state">No records awaiting finance approval.</div>}</section><section className="panel"><div className="panel-head"><div><h3>Finance controls</h3><p>Designed for traceable accounting</p></div><ShieldCheck size={19} color="#438765"/></div><ul className="finance-control-list"><li>Approval and preparation are recorded separately.</li><li>Every invoice and vendor bill links to a job or cost centre.</li><li>GST, credit notes, payments and Tally sync are audit-tracked.</li><li>Admins have oversight; finance approvers control approval actions.</li></ul></section></div>
    {formOpen&&<div className="modal-backdrop"><form className="modal" onSubmit={createRecord}><div className="modal-head"><div><span className="eyebrow">FINANCE REGISTER</span><h2>{form.kind==="Customer invoice"?"Create customer invoice":"Record vendor bill"}</h2></div><button type="button" className="icon-btn" onClick={()=>setFormOpen(false)}><X/></button></div><label>Document type<select value={form.kind} onChange={e=>setForm({...form,kind:e.target.value})}><option>Customer invoice</option><option>Vendor bill</option></select></label><label>{form.kind==="Customer invoice"?"Customer name":"Vendor / supplier name"}<input required value={form.party} onChange={e=>setForm({...form,party:e.target.value})} placeholder="Enter party name"/></label><label>Linked job reference<input value={form.job} onChange={e=>setForm({...form,job:e.target.value})} placeholder="e.g. SRV-TRN-2026-0016"/></label><label>Description<input value={form.description} onChange={e=>setForm({...form,description:e.target.value})} placeholder="Service or expense details"/></label><div className="form-grid"><label>Base amount (₹)<input required type="number" min="0" step="0.01" value={form.amount} onChange={e=>setForm({...form,amount:e.target.value})}/></label><label>GST rate (%)<select value={form.tax} onChange={e=>setForm({...form,tax:e.target.value})}>{["0","5","12","18","28"].map(x=><option key={x}>{x}</option>)}</select></label></div><label>Due date<input type="date" value={form.due} onChange={e=>setForm({...form,due:e.target.value})}/></label><div className="modal-actions"><button type="button" className="btn secondary" onClick={()=>setFormOpen(false)}>Cancel</button><button className="btn primary"><Check size={16}/> Save to finance queue</button></div><p className="finance-form-note">Preview only: saved locally in this browser session. Production approval, GST validation and invoice numbering will be server-controlled.</p></form></div>}
  </>;
}

function Placeholder({title,desc,icon:Icon}){return <><PageHeading eyebrow="MANAGEMENT" title={title} desc={desc}/><div className="panel placeholder"><div className="placeholder-icon"><Icon size={27}/></div><h3>Module foundation created</h3><p>This workspace is mapped in the product architecture. Its live workflows will be connected to the shared company database in the next implementation stage.</p><span className="muted-tag">Backend integration pending</span></div></>}
export default App;
