-- Sequential dual LR numbering migration v2
-- Apply AFTER transport_lr_module.sql in a backed-up development database.
-- Manual means a separately selected, sequential MLR series (not a free-typed number).

alter table public.lr_numbering_series
  add column series_type text not null default 'system'
  check (series_type in ('system','manual'));

alter table public.lr_numbering_series
  drop constraint if exists lr_numbering_series_organization_id_branch_code_financial_year_prefix_key;
alter table public.lr_numbering_series
  add constraint lr_numbering_series_scope_type_unique
  unique (organization_id, branch_code, financial_year, series_type);

alter table public.lorry_receipts
  add column number_source text not null default 'system'
    check (number_source in ('system','manual')),
  add column manual_reason text,
  add column manual_approved_by uuid references public.profiles(id),
  add column manual_approved_at timestamptz;

-- Provision both series for each organisation/branch/financial year.
-- Prefix and padding are configurable by authorised administrators.
-- Example: system=SRV/2026-27/00001; manual=MLR/2026-27/00001.

create or replace function public.allocate_lr_number(
  p_org uuid, p_source text, p_branch text, p_financial_year text
) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_prefix text;
  v_next bigint;
  v_padding integer;
begin
  if p_source not in ('system','manual') then
    raise exception 'Invalid LR number series';
  end if;

  select prefix, next_number, padding
    into v_prefix, v_next, v_padding
  from public.lr_numbering_series
  where organization_id = p_org
    and branch_code = p_branch
    and financial_year = p_financial_year
    and series_type = p_source
    and active = true
  for update;

  if not found then
    raise exception 'No active % LR numbering series configured for branch % and financial year %', p_source, p_branch, p_financial_year;
  end if;

  update public.lr_numbering_series
     set next_number = next_number + 1
   where organization_id = p_org
     and branch_code = p_branch
     and financial_year = p_financial_year
     and series_type = p_source;

  return v_prefix || '/' || p_financial_year || '/' || lpad(v_next::text, v_padding, '0');
end;
$$;

create or replace function public.assign_lr_number_before_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_fy text;
  v_branch text;
begin
  v_branch := coalesce(nullif(current_setting('app.lr_branch_code', true), ''), 'MAIN');
  v_fy := coalesce(nullif(new.financial_year, ''),
    case when extract(month from new.issue_date) >= 4
      then to_char(new.issue_date, 'YYYY') || '-' || right((extract(year from new.issue_date)::int + 1)::text, 2)
      else (extract(year from new.issue_date)::int - 1)::text || '-' || right(extract(year from new.issue_date)::int::text, 2)
    end);

  if new.number_source = 'manual' and nullif(trim(new.manual_reason), '') is null then
    raise exception 'A reason is mandatory for a manual-series LR';
  end if;

  new.financial_year := v_fy;
  new.lr_number := public.allocate_lr_number(new.organization_id, new.number_source, v_branch, v_fy);
  new.series_code := case when new.number_source = 'manual' then 'MANUAL' else 'SYSTEM' end;
  new.manual_approved_by := null;
  new.manual_approved_at := null;
  return new;
end;
$$;

create trigger lr_assign_sequential_number
before insert on public.lorry_receipts
for each row execute function public.assign_lr_number_before_insert();

create or replace function public.enforce_manual_lr_approval()
returns trigger language plpgsql as $$
begin
  if new.number_source = 'manual' then
    if nullif(trim(new.manual_reason), '') is null then
      raise exception 'Manual LR reason is required';
    end if;
    if new.status in ('issued','in_transit','delivered','closed') and
       (new.manual_approved_by is null or new.manual_approved_at is null) then
      raise exception 'Manual-series LR must be approved before issue';
    end if;
    if new.manual_approved_by is not null and new.manual_approved_by = new.prepared_by then
      raise exception 'Manual LR preparer cannot approve their own LR';
    end if;
    if tg_op = 'UPDATE' and old.number_source = 'manual' and
       (new.lr_number <> old.lr_number or new.number_source <> old.number_source) then
      raise exception 'Manual LR number and series cannot be changed after allocation';
    end if;
  else
    if tg_op = 'UPDATE' and new.lr_number <> old.lr_number then
      raise exception 'Allocated LR number cannot be changed';
    end if;
  end if;
  return new;
end;
$$;
create trigger lr_manual_approval_before_write
before update on public.lorry_receipts
for each row execute function public.enforce_manual_lr_approval();

comment on column public.lorry_receipts.number_source is 'system or manual; both allocate from independent locked sequential counters.';
comment on column public.lorry_receipts.manual_reason is 'Mandatory reason for use of the separate manual LR sequence.';
comment on table public.lr_numbering_series is 'Independent sequential LR counters by organisation, branch, financial year and series type.';
