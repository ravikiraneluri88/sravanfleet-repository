-- Sravan Operations Hub: Transport Movement + LR Generation module (draft migration)
-- Apply only after reviewing the deployed schema in a backed-up development project.
-- Assumes foundation tables: organizations, profiles, jobs, organization_members,
-- and helper function public.is_org_member(uuid).

create type public.transport_vehicle_ownership as enum ('company','outside_hired');
create type public.transport_movement_status as enum
  ('planned','vehicle_assigned','dispatched','in_transit','delayed','held','arrived','unloaded','closed','cancelled');
create type public.transport_route_type as enum
  ('port_to_warehouse','port_to_cfs','warehouse_to_factory','factory_to_warehouse',
   'cfs_to_factory','factory_to_cfs','other');
create type public.lr_status as enum ('draft','generated','issued','in_transit','delivered','closed','cancelled','void');

create table public.transport_vehicles (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  vehicle_number text not null,
  ownership public.transport_vehicle_ownership not null,
  vehicle_type text,
  owner_or_vendor_name text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (organization_id, vehicle_number)
);

create table public.transport_movements (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  job_id uuid references public.jobs(id) on delete restrict,
  movement_number text not null,
  route_type public.transport_route_type not null,
  origin_name text not null,
  destination_name text not null,
  vehicle_id uuid references public.transport_vehicles(id) on delete restrict,
  vehicle_ownership public.transport_vehicle_ownership not null,
  vehicle_number_snapshot text not null,
  driver_name text,
  driver_phone text,
  cargo_description text,
  quantity numeric(14,3),
  quantity_uom text,
  lr_required boolean not null,
  status public.transport_movement_status not null default 'planned',
  planned_dispatch_at timestamptz,
  dispatched_at timestamptz,
  arrived_at timestamptz,
  closed_at timestamptz,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, movement_number)
);

create table public.lorry_receipts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  movement_id uuid not null unique references public.transport_movements(id) on delete restrict,
  lr_number text not null,
  series_code text,
  financial_year text,
  issue_date date not null default current_date,
  consignor_name text,
  consignor_address text,
  consignor_gstin text,
  consignee_name text,
  consignee_address text,
  consignee_gstin text,
  invoice_or_challan_ref text,
  eway_bill_number text,
  cargo_description text not null,
  packages numeric(14,3),
  weight numeric(14,3),
  weight_uom text,
  freight_amount numeric(14,2),
  status public.lr_status not null default 'draft',
  prepared_by uuid not null references public.profiles(id),
  issued_by uuid references public.profiles(id),
  issued_at timestamptz,
  delivered_at timestamptz,
  cancelled_at timestamptz,
  cancellation_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, lr_number)
);

create table public.transport_movement_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  movement_id uuid not null references public.transport_movements(id) on delete cascade,
  event_type text not null,
  event_time timestamptz not null default now(),
  location_name text,
  latitude numeric(10,7),
  longitude numeric(10,7),
  note text,
  attachment_path text,
  actor_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.lr_numbering_series (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  branch_code text not null default 'MAIN',
  financial_year text not null,
  prefix text not null default 'LR',
  next_number bigint not null default 1 check (next_number > 0),
  padding integer not null default 5 check (padding between 1 and 12),
  active boolean not null default true,
  unique (organization_id, branch_code, financial_year, prefix)
);

create index transport_movements_org_status_idx on public.transport_movements(organization_id, status, created_at desc);
create index transport_movements_job_idx on public.transport_movements(job_id);
create index lorry_receipts_org_date_idx on public.lorry_receipts(organization_id, issue_date desc);
create index movement_events_movement_time_idx on public.transport_movement_events(movement_id, event_time desc);

-- Server-side route/ownership decision. Outside vehicles always require an LR.
-- The listed factory/plant routes require an LR regardless of vehicle ownership.
create or replace function public.transport_lr_required(
  p_route public.transport_route_type,
  p_ownership public.transport_vehicle_ownership
) returns boolean language sql immutable as $$
  select p_ownership = 'outside_hired' or p_route in
    ('warehouse_to_factory','factory_to_warehouse','cfs_to_factory','factory_to_cfs');
$$;

create or replace function public.enforce_transport_lr_rule()
returns trigger language plpgsql as $$
begin
  if new.route_type = 'other' and new.vehicle_ownership = 'company' then
    raise exception 'Unclassified company-vehicle route: supervisor must classify LR requirement before saving';
  end if;
  new.lr_required := public.transport_lr_required(new.route_type, new.vehicle_ownership);
  if new.vehicle_id is not null then
    if not exists (
      select 1 from public.transport_vehicles v
      where v.id = new.vehicle_id and v.organization_id = new.organization_id
        and v.vehicle_number = new.vehicle_number_snapshot and v.ownership = new.vehicle_ownership
    ) then
      raise exception 'Vehicle does not match the selected organisation, number or ownership';
    end if;
  end if;
  if new.status in ('dispatched','in_transit','arrived','unloaded','closed') and new.lr_required
     and not exists (select 1 from public.lorry_receipts lr where lr.movement_id = new.id and lr.status in ('issued','in_transit','delivered','closed')) then
    raise exception 'An issued LR is required before this movement can be dispatched';
  end if;
  new.updated_at := now();
  return new;
end;
$$;
create trigger transport_movement_rule_before_write
before insert or update on public.transport_movements
for each row execute function public.enforce_transport_lr_rule();

-- Prevent issuing an LR against a movement classified as tracking-only.
create or replace function public.enforce_lr_movement_requirement()
returns trigger language plpgsql as $$
declare v_org uuid; v_required boolean;
begin
  select organization_id, lr_required into v_org, v_required
  from public.transport_movements where id = new.movement_id;
  if v_org is null or v_org <> new.organization_id then
    raise exception 'LR and movement organisation mismatch';
  end if;
  if not v_required then
    raise exception 'This internal movement is tracking-only and must not generate an LR';
  end if;
  if new.status in ('issued','in_transit','delivered','closed') and new.issued_by is null then
    raise exception 'Issued LR must record the issuing user';
  end if;
  new.updated_at := now();
  return new;
end;
$$;
create trigger lr_movement_requirement_before_write
before insert or update on public.lorry_receipts
for each row execute function public.enforce_lr_movement_requirement();

alter table public.transport_vehicles enable row level security;
alter table public.transport_movements enable row level security;
alter table public.lorry_receipts enable row level security;
alter table public.transport_movement_events enable row level security;
alter table public.lr_numbering_series enable row level security;

create policy "members read transport vehicles" on public.transport_vehicles
for select to authenticated using (public.is_org_member(organization_id));
create policy "transport managers manage vehicles" on public.transport_vehicles
for all to authenticated using (public.has_org_role(organization_id, array['super_admin','management','department_head','supervisor']::public.member_role[]))
with check (public.has_org_role(organization_id, array['super_admin','management','department_head','supervisor']::public.member_role[]));

create policy "members read transport movements" on public.transport_movements
for select to authenticated using (public.is_org_member(organization_id));
create policy "members create transport movements" on public.transport_movements
for insert to authenticated with check (public.is_org_member(organization_id) and created_by = auth.uid());
create policy "transport team update movements" on public.transport_movements
for update to authenticated using (public.has_org_role(organization_id, array['super_admin','management','department_head','supervisor','employee']::public.member_role[]))
with check (public.is_org_member(organization_id));

create policy "members read lorry receipts" on public.lorry_receipts
for select to authenticated using (public.is_org_member(organization_id));
create policy "transport staff create lorry receipts" on public.lorry_receipts
for insert to authenticated with check (public.is_org_member(organization_id) and prepared_by = auth.uid());
create policy "transport supervisors update lorry receipts" on public.lorry_receipts
for update to authenticated using (public.has_org_role(organization_id, array['super_admin','management','department_head','supervisor']::public.member_role[]))
with check (public.is_org_member(organization_id));

create policy "members read movement events" on public.transport_movement_events
for select to authenticated using (public.is_org_member(organization_id));
create policy "members add movement events" on public.transport_movement_events
for insert to authenticated with check (public.is_org_member(organization_id) and actor_id = auth.uid());

create policy "transport managers read numbering series" on public.lr_numbering_series
for select to authenticated using (public.is_org_member(organization_id));
create policy "transport managers manage numbering series" on public.lr_numbering_series
for all to authenticated using (public.has_org_role(organization_id, array['super_admin','management','department_head']::public.member_role[]))
with check (public.has_org_role(organization_id, array['super_admin','management','department_head']::public.member_role[]));

comment on table public.transport_movements is 'Every physical cargo movement, including internal trips that do not need an LR.';
comment on table public.lorry_receipts is 'Separate LR document linked one-to-one to an LR-required movement.';
