-- Debts and their payments.

create table public.debts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  direction public.debt_direction not null,
  counterparty text not null check (btrim(counterparty) <> ''),
  amount bigint not null check (amount > 0),
  opened_on date not null,
  due_on date,
  note text,
  -- Calculated by a trigger, a value sent by the client is ignored.
  status public.debt_status not null default 'open',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, id),
  check (due_on >= opened_on)
);
create index debts_status_due_idx on public.debts (user_id, status, due_on);

create trigger debts_updated_at before update on public.debts
  for each row execute function public.set_updated_at();

alter table public.debts enable row level security;
revoke all on public.debts from anon, authenticated;
grant select, insert, update, delete on public.debts to authenticated, service_role;
create policy "own rows" on public.debts for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create table public.debt_payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  debt_id uuid not null,
  amount bigint not null check (amount > 0),
  paid_on date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, id),
  foreign key (user_id, debt_id) references public.debts (user_id, id) on delete cascade
);
create index debt_payments_debt_idx on public.debt_payments (user_id, debt_id, paid_on);

create trigger debt_payments_updated_at before update on public.debt_payments
  for each row execute function public.set_updated_at();

alter table public.debt_payments enable row level security;
revoke all on public.debt_payments from anon, authenticated;
grant select, insert, update, delete on public.debt_payments to authenticated, service_role;
create policy "own rows" on public.debt_payments for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Deleting a payment deletes its transaction, so debts and the budget stay in step.
alter table public.transactions
  add foreign key (user_id, debt_payment_id)
  references public.debt_payments (user_id, id) on delete cascade;

-- Runs on every write to a debt: status always follows the payments.
create function public.calc_debt_status()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  paid bigint;
begin
  select coalesce(sum(p.amount), 0) into paid
  from public.debt_payments p
  where p.debt_id = new.id and p.user_id = new.user_id;

  if paid > new.amount then
    raise exception 'debt_overpaid' using errcode = 'check_violation',
      detail = format('paid %s of %s', paid, new.amount);
  end if;

  new.status = case when paid = new.amount then 'closed' else 'open' end::public.debt_status;
  return new;
end;
$$;

revoke execute on function public.calc_debt_status() from public, anon, authenticated;

create trigger debts_calc_status before insert or update on public.debts
  for each row execute function public.calc_debt_status();

-- Locks the debt before a payment is written, so parallel payments wait for each other.
create function public.lock_debt()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  perform 1 from public.debts d where d.id = new.debt_id for update;
  return new;
end;
$$;

revoke execute on function public.lock_debt() from public, anon, authenticated;

create trigger debt_payments_lock_debt before insert or update on public.debt_payments
  for each row execute function public.lock_debt();

-- Touches the debt, which recalculates its status and rejects an overpayment.
-- Security definer: when an account is deleted this runs as the Auth service, which has
-- no rights on public tables. The user_id filter keeps it away from other users' debts.
create function public.refresh_debt()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op <> 'INSERT' then
    update public.debts set status = status
    where id = old.debt_id and user_id = old.user_id;
  end if;
  if tg_op = 'INSERT' or (tg_op = 'UPDATE' and new.debt_id <> old.debt_id) then
    update public.debts set status = status
    where id = new.debt_id and user_id = new.user_id;
  end if;
  return null;
end;
$$;

revoke execute on function public.refresh_debt() from public, anon, authenticated;

create trigger debt_payments_refresh_debt after insert or update or delete on public.debt_payments
  for each row execute function public.refresh_debt();

create view public.debts_with_balance
with (security_invoker = true)
as
select
  d.id,
  d.user_id,
  d.direction,
  d.counterparty,
  d.amount,
  d.opened_on,
  d.due_on,
  d.note,
  d.status,
  d.created_at,
  d.updated_at,
  coalesce(p.paid, 0)::bigint as paid,
  (d.amount - coalesce(p.paid, 0))::bigint as balance
from public.debts d
left join lateral (
  select sum(dp.amount) as paid
  from public.debt_payments dp
  where dp.user_id = d.user_id and dp.debt_id = d.id
) p on true;

revoke all on public.debts_with_balance from anon, authenticated;
grant select on public.debts_with_balance to authenticated, service_role;
