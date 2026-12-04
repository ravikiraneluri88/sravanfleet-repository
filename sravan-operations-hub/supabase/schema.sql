-- Sravan Operations Hub — PostgreSQL foundation
-- Run in a fresh Supabase project after reviewing the security model.
-- Never expose a service_role key in browser code.

create extension if not exists pgcrypto;

create type public.member_role as enum ('super_admin','management','department_head','supervisor','employee');
create type public.job_status as enum ('new','assigned','in_progress','pending','blocked','on_hold','completed','cancelled');
create type public.task_status as enum ('pending','in_progress','blocked','completed','cancelled');
create type public.job_priority as enum ('low','normal','high','urgent');
create type public.conversation_kind as enum ('company','department','direct','job');

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text unique not null,
  timezone text not null default 'Asia/Kolkata',
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  phone text,
  designation text,
  avatar_url text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.departments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  code text not null,
  created_at timestamptz not null default now(),
  unique (organization_id, code),
  unique (organization_id, name)
);

create table public.organization_members (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  department_id uuid references public.departments(id) on delete set null,
  role public.member_role not null default 'employee',
  active boolean not null default true,
  joined_at timestamptz not null default now(),
  primary key (organization_id, user_id)
);

create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  job_number text not null,
  title text not null,
  job_type text not null,
  direction text check (direction in ('import','export','domestic','other')),
  customer_name text,
  customer_reference text,
  vessel_name text,
  port_name text,
  container_number text,
  cargo_description text,
  department_id uuid references public.departments(id) on delete set null,
  status public.job_status not null default 'new',
  priority public.job_priority not null default 'normal',
  owner_id uuid references public.profiles(id) on delete set null,
  due_at timestamptz,
  started_at timestamptz,
  completed_at timestamptz,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, job_number)
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  job_id uuid references public.jobs(id) on delete cascade,
  title text not null,
  description text,
  department_id uuid references public.departments(id) on delete set null,
  assigned_to uuid references public.profiles(id) on delete set null,
  status public.task_status not null default 'pending',
  priority public.job_priority not null default 'normal',
  due_at timestamptz,
  completed_at timestamptz,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.job_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  job_id uuid not null references public.jobs(id) on delete cascade,
  event_type text not null,
  summary text not null,
  details jsonb not null default '{}'::jsonb,
  actor_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  kind public.conversation_kind not null,
  title text,
  department_id uuid references public.departments(id) on delete cascade,
  job_id uuid references public.jobs(id) on delete cascade,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now()
);

create table public.conversation_members (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  last_read_at timestamptz,
  primary key (conversation_id, user_id)
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id),
  body text,
  message_type text not null default 'text' check (message_type in ('text','voice','file','system')),
  attachment_path text,
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  deleted_at timestamptz,
  check (body is not null or attachment_path is not null)
);

create table public.call_sessions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  conversation_id uuid references public.conversations(id) on delete set null,
  initiated_by uuid not null references public.profiles(id),
  provider_call_id text,
  status text not null default 'initiated',
  started_at timestamptz,
  ended_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  job_id uuid references public.jobs(id) on delete cascade,
  uploaded_by uuid not null references public.profiles(id),
  document_type text not null,
  file_name text not null,
  storage_path text not null,
  content_type text,
  created_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  body text,
  target_type text,
  target_id uuid,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  before_data jsonb,
  after_data jsonb,
  created_at timestamptz not null default now()
);

create index jobs_org_status_idx on public.jobs(organization_id, status);
create index jobs_org_due_idx on public.jobs(organization_id, due_at);
create index tasks_org_assignee_idx on public.tasks(organization_id, assigned_to, status);
create index job_events_job_created_idx on public.job_events(job_id, created_at desc);
create index messages_conversation_created_idx on public.messages(conversation_id, created_at);
create index notifications_recipient_read_idx on public.notifications(recipient_id, read_at);

-- Security helpers. SECURITY DEFINER avoids recursive RLS evaluation on organization_members.
create or replace function public.is_org_member(target_org uuid)
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.organization_members m
    where m.organization_id = target_org
      and m.user_id = auth.uid()
      and m.active = true
  );
$$;

create or replace function public.has_org_role(target_org uuid, allowed public.member_role[])
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.organization_members m
    where m.organization_id = target_org
      and m.user_id = auth.uid()
      and m.active = true
      and m.role = any(allowed)
  );
$$;

create or replace function public.is_conversation_member(target_conversation uuid)
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id = target_conversation
      and cm.user_id = auth.uid()
  );
$$;

grant execute on function public.is_org_member(uuid) to authenticated;
grant execute on function public.has_org_role(uuid, public.member_role[]) to authenticated;
grant execute on function public.is_conversation_member(uuid) to authenticated;

alter table public.organizations enable row level security;
alter table public.profiles enable row level security;
alter table public.departments enable row level security;
alter table public.organization_members enable row level security;
alter table public.jobs enable row level security;
alter table public.tasks enable row level security;
alter table public.job_events enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;
alter table public.call_sessions enable row level security;
alter table public.documents enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_logs enable row level security;

-- Organization visibility and membership. Initial organization bootstrap should be performed
-- by a trusted administrator through the Supabase SQL editor or a protected server function.
create policy "members can read their organizations" on public.organizations
for select to authenticated using (public.is_org_member(id));

create policy "members can read profiles in their organization" on public.profiles
for select to authenticated using (
  id = auth.uid() or exists (
    select 1 from public.organization_members mine
    join public.organization_members theirs on theirs.organization_id = mine.organization_id
    where mine.user_id = auth.uid() and mine.active and theirs.user_id = profiles.id and theirs.active
  )
);
create policy "users can update their own profile" on public.profiles
for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy "members read departments" on public.departments
for select to authenticated using (public.is_org_member(organization_id));
create policy "managers manage departments" on public.departments
for all to authenticated using (public.has_org_role(organization_id, array['super_admin','management']::public.member_role[]))
with check (public.has_org_role(organization_id, array['super_admin','management']::public.member_role[]));

create policy "members read memberships" on public.organization_members
for select to authenticated using (public.is_org_member(organization_id));
create policy "admins manage memberships" on public.organization_members
for all to authenticated using (public.has_org_role(organization_id, array['super_admin','management']::public.member_role[]))
with check (public.has_org_role(organization_id, array['super_admin','management']::public.member_role[]));

-- Operational records are visible within the company; edits are restricted to managers,
-- department heads, supervisors and the assigned owner where appropriate.
create policy "members read jobs" on public.jobs
for select to authenticated using (public.is_org_member(organization_id));
create policy "authorized staff create jobs" on public.jobs
for insert to authenticated with check (
  public.has_org_role(organization_id, array['super_admin','management','department_head','supervisor','employee']::public.member_role[])
  and created_by = auth.uid()
);
create policy "authorized staff update jobs" on public.jobs
for update to authenticated using (
  public.has_org_role(organization_id, array['super_admin','management','department_head','supervisor']::public.member_role[])
  or owner_id = auth.uid()
) with check (public.is_org_member(organization_id));

create policy "members read tasks" on public.tasks
for select to authenticated using (public.is_org_member(organization_id));
create policy "authorized staff create tasks" on public.tasks
for insert to authenticated with check (public.is_org_member(organization_id) and created_by = auth.uid());
create policy "assigned staff or supervisors update tasks" on public.tasks
for update to authenticated using (
  assigned_to = auth.uid() or public.has_org_role(organization_id, array['super_admin','management','department_head','supervisor']::public.member_role[])
) with check (public.is_org_member(organization_id));

create policy "members read job events" on public.job_events
for select to authenticated using (public.is_org_member(organization_id));
create policy "members add job events" on public.job_events
for insert to authenticated with check (public.is_org_member(organization_id) and actor_id = auth.uid());

create policy "members read conversations" on public.conversations
for select to authenticated using (
  public.is_org_member(organization_id) and (
    kind in ('company','department') or public.is_conversation_member(id)
  )
);
create policy "members create conversations" on public.conversations
for insert to authenticated with check (public.is_org_member(organization_id) and created_by = auth.uid());

create policy "conversation participants read members" on public.conversation_members
for select to authenticated using (
  exists(select 1 from public.conversations c where c.id = conversation_id and public.is_org_member(c.organization_id))
);
create policy "conversation participants manage membership" on public.conversation_members
for insert to authenticated with check (
  user_id = auth.uid() or exists(
    select 1 from public.conversations c
    where c.id = conversation_id and public.has_org_role(c.organization_id, array['super_admin','management','department_head','supervisor']::public.member_role[])
  )
);
create policy "conversation owners remove membership" on public.conversation_members
for delete to authenticated using (user_id = auth.uid());

create policy "conversation participants read messages" on public.messages
for select to authenticated using (public.is_conversation_member(conversation_id));
create policy "participants send messages" on public.messages
for insert to authenticated with check (
  sender_id = auth.uid() and public.is_conversation_member(conversation_id)
);
create policy "senders edit own messages" on public.messages
for update to authenticated using (sender_id = auth.uid()) with check (sender_id = auth.uid());

create policy "members read calls" on public.call_sessions
for select to authenticated using (public.is_org_member(organization_id));
create policy "members create calls" on public.call_sessions
for insert to authenticated with check (public.is_org_member(organization_id) and initiated_by = auth.uid());

create policy "members read documents" on public.documents
for select to authenticated using (public.is_org_member(organization_id));
create policy "members upload documents" on public.documents
for insert to authenticated with check (public.is_org_member(organization_id) and uploaded_by = auth.uid());

create policy "users read own notifications" on public.notifications
for select to authenticated using (recipient_id = auth.uid());
create policy "users update own notifications" on public.notifications
for update to authenticated using (recipient_id = auth.uid()) with check (recipient_id = auth.uid());

create policy "management read audit logs" on public.audit_logs
for select to authenticated using (public.has_org_role(organization_id, array['super_admin','management']::public.member_role[]));
create policy "members create audit logs" on public.audit_logs
for insert to authenticated with check (public.is_org_member(organization_id) and actor_id = auth.uid());

-- Storage buckets and call-provider integration should be configured separately.
-- Use private buckets with policies tied to organization/job membership.

-- Finance and billing module (customer invoices + vendor bills + Tally bridge)
-- Finance staff prepare documents; finance managers approve them. Super admins
-- and management retain oversight. Customer/vendor users are not granted portal access.
-- Finance is a separate scoped role so an employee can retain their department role too.
alter table public.organization_members add column if not exists finance_role text
  check (finance_role is null or finance_role in ('finance_staff','finance_manager'));

create or replace function public.has_finance_role(target_org uuid, allowed text[])
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.organization_members m
    where m.organization_id = target_org and m.user_id = auth.uid()
      and m.active = true and m.finance_role = any(allowed)
  );
$$;
grant execute on function public.has_finance_role(uuid,text[]) to authenticated;

create type public.finance_document_status as enum (
  'draft','submitted','under_review','approved','issued','part_paid','paid','overdue','rejected','void'
);
create type public.finance_document_kind as enum ('customer_invoice','vendor_bill');
create type public.finance_payment_direction as enum ('receivable','payable');

create table public.job_charge_items (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  job_id uuid not null references public.jobs(id) on delete restrict,
  charge_code text,
  description text not null,
  quantity numeric(14,3) not null default 1 check (quantity > 0),
  unit text not null default 'job',
  unit_rate numeric(14,2) not null default 0 check (unit_rate >= 0),
  tax_rate numeric(5,2) not null default 0 check (tax_rate between 0 and 100),
  billable_to_customer boolean not null default true,
  cost_to_company boolean not null default false,
  source_department_id uuid references public.departments(id) on delete set null,
  source_task_id uuid references public.tasks(id) on delete set null,
  evidence_document_id uuid references public.documents(id) on delete set null,
  entered_by uuid not null references public.profiles(id),
  approved_for_billing_at timestamptz,
  approved_for_billing_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.customer_invoices (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  invoice_number text not null,
  job_id uuid references public.jobs(id) on delete restrict,
  customer_name text not null,
  customer_gstin text,
  place_of_supply text,
  invoice_date date not null default current_date,
  due_date date,
  currency_code char(3) not null default 'INR',
  subtotal numeric(14,2) not null default 0 check (subtotal >= 0),
  tax_total numeric(14,2) not null default 0 check (tax_total >= 0),
  round_off numeric(10,2) not null default 0,
  grand_total numeric(14,2) not null default 0 check (grand_total >= 0),
  amount_paid numeric(14,2) not null default 0 check (amount_paid >= 0),
  status public.finance_document_status not null default 'draft',
  prepared_by uuid not null references public.profiles(id),
  approved_by uuid references public.profiles(id),
  approved_at timestamptz,
  issued_at timestamptz,
  notes text,
  tally_voucher_id text,
  tally_sync_status text not null default 'not_synced' check (tally_sync_status in ('not_synced','queued','synced','failed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, invoice_number),
  check (amount_paid <= grand_total)
);

create table public.customer_invoice_lines (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.customer_invoices(id) on delete cascade,
  job_charge_item_id uuid references public.job_charge_items(id) on delete set null,
  description text not null,
  hsn_sac_code text,
  quantity numeric(14,3) not null default 1,
  unit text not null default 'service',
  unit_rate numeric(14,2) not null default 0,
  taxable_value numeric(14,2) not null default 0,
  cgst_rate numeric(5,2) not null default 0,
  sgst_rate numeric(5,2) not null default 0,
  igst_rate numeric(5,2) not null default 0,
  tax_amount numeric(14,2) not null default 0,
  line_total numeric(14,2) not null default 0
);

create table public.vendor_bills (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  internal_reference text not null,
  vendor_name text not null,
  vendor_gstin text,
  vendor_invoice_number text,
  job_id uuid references public.jobs(id) on delete restrict,
  bill_date date not null default current_date,
  due_date date,
  currency_code char(3) not null default 'INR',
  subtotal numeric(14,2) not null default 0 check (subtotal >= 0),
  tax_total numeric(14,2) not null default 0 check (tax_total >= 0),
  grand_total numeric(14,2) not null default 0 check (grand_total >= 0),
  amount_paid numeric(14,2) not null default 0 check (amount_paid >= 0),
  status public.finance_document_status not null default 'submitted',
  prepared_by uuid not null references public.profiles(id),
  approved_by uuid references public.profiles(id),
  approved_at timestamptz,
  notes text,
  attachment_document_id uuid references public.documents(id) on delete set null,
  tally_voucher_id text,
  tally_sync_status text not null default 'not_synced' check (tally_sync_status in ('not_synced','queued','synced','failed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, internal_reference),
  check (amount_paid <= grand_total)
);

create table public.vendor_bill_lines (
  id uuid primary key default gen_random_uuid(),
  vendor_bill_id uuid not null references public.vendor_bills(id) on delete cascade,
  job_charge_item_id uuid references public.job_charge_items(id) on delete set null,
  description text not null,
  hsn_sac_code text,
  quantity numeric(14,3) not null default 1,
  unit text not null default 'service',
  unit_rate numeric(14,2) not null default 0,
  taxable_value numeric(14,2) not null default 0,
  tax_rate numeric(5,2) not null default 0,
  tax_amount numeric(14,2) not null default 0,
  line_total numeric(14,2) not null default 0
);

create table public.finance_payments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  direction public.finance_payment_direction not null,
  customer_invoice_id uuid references public.customer_invoices(id) on delete restrict,
  vendor_bill_id uuid references public.vendor_bills(id) on delete restrict,
  amount numeric(14,2) not null check (amount > 0),
  payment_date date not null default current_date,
  payment_mode text,
  bank_reference text,
  notes text,
  recorded_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  check ((customer_invoice_id is not null) <> (vendor_bill_id is not null))
);

create table public.finance_approval_events (
  id bigint generated always as identity primary key,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  document_kind public.finance_document_kind not null,
  document_id uuid not null,
  action text not null check (action in ('submitted','approved','rejected','issued','voided','payment_recorded')),
  actor_id uuid not null references public.profiles(id),
  remarks text,
  created_at timestamptz not null default now()
);

create table public.tally_sync_events (
  id bigint generated always as identity primary key,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  document_kind public.finance_document_kind not null,
  document_id uuid not null,
  direction text not null check (direction in ('export_to_tally','import_from_tally')),
  status text not null check (status in ('queued','success','failed')),
  tally_voucher_id text,
  request_summary jsonb not null default '{}'::jsonb,
  response_summary jsonb not null default '{}'::jsonb,
  attempted_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

create index job_charge_items_job_idx on public.job_charge_items(job_id, created_at desc);
create index customer_invoices_org_status_idx on public.customer_invoices(organization_id, status, due_date);
create index vendor_bills_org_status_idx on public.vendor_bills(organization_id, status, due_date);
create index finance_payments_org_date_idx on public.finance_payments(organization_id, payment_date desc);

alter table public.job_charge_items enable row level security;
alter table public.customer_invoices enable row level security;
alter table public.customer_invoice_lines enable row level security;
alter table public.vendor_bills enable row level security;
alter table public.vendor_bill_lines enable row level security;
alter table public.finance_payments enable row level security;
alter table public.finance_approval_events enable row level security;
alter table public.tally_sync_events enable row level security;

-- Finance visibility is restricted to finance staff/managers and company leadership.
create policy "finance roles read charge items" on public.job_charge_items
for select to authenticated using (
  (public.has_finance_role(organization_id, array['finance_staff','finance_manager']) or public.has_org_role(organization_id, array['super_admin','management']::public.member_role[]))
  or public.has_org_role(organization_id, array['department_head','supervisor']::public.member_role[])
);
create policy "finance staff create charge items" on public.job_charge_items
for insert to authenticated with check (
  entered_by = auth.uid() and (public.has_finance_role(organization_id, array['finance_staff','finance_manager']) or public.has_org_role(organization_id, array['super_admin','management','department_head','supervisor']::public.member_role[]))
);
create policy "finance roles update charge items" on public.job_charge_items
for update to authenticated using ((public.has_finance_role(organization_id, array['finance_staff','finance_manager']) or public.has_org_role(organization_id, array['super_admin','management']::public.member_role[])))
with check (public.is_org_member(organization_id));

create policy "finance read customer invoices" on public.customer_invoices
for select to authenticated using ((public.has_finance_role(organization_id, array['finance_staff','finance_manager']) or public.has_org_role(organization_id, array['super_admin','management']::public.member_role[])));
create policy "finance staff prepare customer invoices" on public.customer_invoices
for insert to authenticated with check (
  prepared_by = auth.uid() and (public.has_finance_role(organization_id, array['finance_staff','finance_manager']) or public.has_org_role(organization_id, array['super_admin']::public.member_role[]))
);
create policy "finance staff update drafts and managers approve invoices" on public.customer_invoices
for update to authenticated using (
  (public.has_finance_role(organization_id, array['finance_staff','finance_manager']) or public.has_org_role(organization_id, array['super_admin']::public.member_role[]))
) with check (public.is_org_member(organization_id));

create policy "finance read customer invoice lines" on public.customer_invoice_lines
for select to authenticated using (exists(select 1 from public.customer_invoices i where i.id = invoice_id and (public.has_finance_role(i.organization_id, array['finance_staff','finance_manager']) or public.has_org_role(i.organization_id, array['super_admin','management']::public.member_role[]))));
create policy "finance manage customer invoice lines" on public.customer_invoice_lines
for all to authenticated using (exists(select 1 from public.customer_invoices i where i.id = invoice_id and (public.has_finance_role(i.organization_id, array['finance_staff','finance_manager']) or public.has_org_role(i.organization_id, array['super_admin']::public.member_role[]))))
with check (exists(select 1 from public.customer_invoices i where i.id = invoice_id and (public.has_finance_role(i.organization_id, array['finance_staff','finance_manager']) or public.has_org_role(i.organization_id, array['super_admin']::public.member_role[]))));

create policy "finance read vendor bills" on public.vendor_bills
for select to authenticated using ((public.has_finance_role(organization_id, array['finance_staff','finance_manager']) or public.has_org_role(organization_id, array['super_admin','management']::public.member_role[])));
create policy "finance staff prepare vendor bills" on public.vendor_bills
for insert to authenticated with check (
  prepared_by = auth.uid() and (public.has_finance_role(organization_id, array['finance_staff','finance_manager']) or public.has_org_role(organization_id, array['super_admin']::public.member_role[]))
);
create policy "finance staff update vendor bills" on public.vendor_bills
for update to authenticated using ((public.has_finance_role(organization_id, array['finance_staff','finance_manager']) or public.has_org_role(organization_id, array['super_admin']::public.member_role[])))
with check (public.is_org_member(organization_id));

create policy "finance read vendor bill lines" on public.vendor_bill_lines
for select to authenticated using (exists(select 1 from public.vendor_bills b where b.id = vendor_bill_id and (public.has_finance_role(b.organization_id, array['finance_staff','finance_manager']) or public.has_org_role(b.organization_id, array['super_admin','management']::public.member_role[]))));
create policy "finance manage vendor bill lines" on public.vendor_bill_lines
for all to authenticated using (exists(select 1 from public.vendor_bills b where b.id = vendor_bill_id and (public.has_finance_role(b.organization_id, array['finance_staff','finance_manager']) or public.has_org_role(b.organization_id, array['super_admin']::public.member_role[]))))
with check (exists(select 1 from public.vendor_bills b where b.id = vendor_bill_id and (public.has_finance_role(b.organization_id, array['finance_staff','finance_manager']) or public.has_org_role(b.organization_id, array['super_admin']::public.member_role[]))));

create policy "finance read payments" on public.finance_payments
for select to authenticated using ((public.has_finance_role(organization_id, array['finance_staff','finance_manager']) or public.has_org_role(organization_id, array['super_admin','management']::public.member_role[])));
create policy "finance staff record payments" on public.finance_payments
for insert to authenticated with check (recorded_by = auth.uid() and (public.has_finance_role(organization_id, array['finance_staff','finance_manager']) or public.has_org_role(organization_id, array['super_admin']::public.member_role[])));

create policy "finance read approval events" on public.finance_approval_events
for select to authenticated using ((public.has_finance_role(organization_id, array['finance_staff','finance_manager']) or public.has_org_role(organization_id, array['super_admin','management']::public.member_role[])));
create policy "finance manager record approval events" on public.finance_approval_events
for insert to authenticated with check (actor_id = auth.uid() and (public.has_finance_role(organization_id, array['finance_manager']) or public.has_org_role(organization_id, array['super_admin']::public.member_role[])));

create policy "finance read tally sync events" on public.tally_sync_events
for select to authenticated using ((public.has_finance_role(organization_id, array['finance_staff','finance_manager']) or public.has_org_role(organization_id, array['super_admin','management']::public.member_role[])));
create policy "finance managers queue tally sync" on public.tally_sync_events
for insert to authenticated with check ((public.has_finance_role(organization_id, array['finance_manager']) or public.has_org_role(organization_id, array['super_admin']::public.member_role[])));

-- Enforce financial approval in the database, not only in the browser UI.
create or replace function public.guard_finance_document_status()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if new.status is distinct from old.status then
    if new.status in ('approved','issued','rejected','void') and not (
      public.has_finance_role(new.organization_id, array['finance_manager'])
      or public.has_org_role(new.organization_id, array['super_admin']::public.member_role[])
    ) then
      raise exception 'Only a finance manager or super administrator can approve, issue, reject or void a finance document';
    end if;
  end if;
  if new.status = 'approved' and old.status is distinct from 'approved' then
    if auth.uid() = new.prepared_by and not public.has_org_role(new.organization_id, array['super_admin']::public.member_role[]) then
      raise exception 'A finance document preparer cannot approve their own document';
    end if;
    new.approved_by := auth.uid();
    new.approved_at := now();
  end if;
  if new.status = 'issued' and old.status is distinct from 'issued' then
    new.issued_at := now();
  end if;
  new.updated_at := now();
  return new;
end;
$$;
create trigger customer_invoice_status_guard before update on public.customer_invoices
for each row execute function public.guard_finance_document_status();
create trigger vendor_bill_status_guard before update on public.vendor_bills
for each row execute function public.guard_finance_document_status();

create or replace function public.log_finance_document_status()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  event_action text;
  kind public.finance_document_kind;
begin
  if new.status is distinct from old.status then
    event_action := case new.status
      when 'approved' then 'approved'
      when 'issued' then 'issued'
      when 'rejected' then 'rejected'
      when 'void' then 'voided'
      when 'paid' then 'payment_recorded'
      when 'part_paid' then 'payment_recorded'
      else 'submitted'
    end;
    kind := case when tg_table_name = 'customer_invoices' then 'customer_invoice'::public.finance_document_kind else 'vendor_bill'::public.finance_document_kind end;
    insert into public.finance_approval_events(organization_id, document_kind, document_id, action, actor_id, remarks)
    values (new.organization_id, kind, new.id, event_action, coalesce(auth.uid(), new.prepared_by), 'Status changed from ' || old.status::text || ' to ' || new.status::text);
  end if;
  return new;
end;
$$;
create trigger customer_invoice_status_audit after update on public.customer_invoices
for each row execute function public.log_finance_document_status();
create trigger vendor_bill_status_audit after update on public.vendor_bills
for each row execute function public.log_finance_document_status();
