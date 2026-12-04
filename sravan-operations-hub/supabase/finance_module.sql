-- Apply after the original Sravan Operations Hub foundation schema.
-- If using the full updated schema.sql on a fresh project, do not apply this separately.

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
