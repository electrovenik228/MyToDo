-- Categories, transactions, recurring payments and budgets. Amounts are whole soms.
-- Links to categories have no "on delete": a category in use can only be archived.
-- They include kind, so an expense cannot get an income category.

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind public.category_kind not null,
  name text not null check (btrim(name) <> ''),
  icon text,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, id, kind)
);
create unique index categories_name_idx on public.categories (user_id, kind, lower(name));

create trigger categories_updated_at before update on public.categories
  for each row execute function public.set_updated_at();

alter table public.categories enable row level security;
revoke all on public.categories from anon, authenticated;
grant select, insert, update, delete on public.categories to authenticated, service_role;
create policy "own rows" on public.categories for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind public.category_kind not null,
  amount bigint not null check (amount > 0),
  category_id uuid not null,
  project_id uuid,
  occurred_on date not null,
  note text,
  source public.transaction_source not null default 'app',
  -- Set when a debt payment is counted in the budget (FR-F-05).
  debt_payment_id uuid unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (user_id, category_id, kind) references public.categories (user_id, id, kind),
  -- Deleting a project keeps its transactions.
  foreign key (user_id, project_id) references public.projects (user_id, id) on delete set null (project_id)
);
create index transactions_date_idx on public.transactions (user_id, occurred_on desc);
create index transactions_category_idx on public.transactions (user_id, category_id, occurred_on);
create index transactions_project_idx on public.transactions (user_id, project_id) where project_id is not null;

create trigger transactions_updated_at before update on public.transactions
  for each row execute function public.set_updated_at();

alter table public.transactions enable row level security;
revoke all on public.transactions from anon, authenticated;
grant select, insert, update, delete on public.transactions to authenticated, service_role;
create policy "own rows" on public.transactions for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create table public.recurring_payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (btrim(title) <> ''),
  amount bigint not null check (amount > 0),
  category_id uuid not null,
  -- Always 'expense': the foreign key below then accepts only expense categories.
  kind public.category_kind not null generated always as ('expense'::public.category_kind) stored,
  -- In shorter months the app uses the last day.
  day_of_month smallint not null check (day_of_month between 1 and 31),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (user_id, category_id, kind) references public.categories (user_id, id, kind)
);
create index recurring_payments_day_idx on public.recurring_payments (user_id, day_of_month) where active;
create index recurring_payments_category_idx on public.recurring_payments (user_id, category_id);

create trigger recurring_payments_updated_at before update on public.recurring_payments
  for each row execute function public.set_updated_at();

alter table public.recurring_payments enable row level security;
revoke all on public.recurring_payments from anon, authenticated;
grant select, insert, update, delete on public.recurring_payments to authenticated, service_role;
create policy "own rows" on public.recurring_payments for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create table public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  category_id uuid not null,
  -- Always 'expense': the foreign key below then accepts only expense categories.
  kind public.category_kind not null generated always as ('expense'::public.category_kind) stored,
  month date not null check (extract(day from month) = 1),
  limit_amount bigint not null check (limit_amount > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (category_id, month),
  foreign key (user_id, category_id, kind) references public.categories (user_id, id, kind)
);
create index budgets_month_idx on public.budgets (user_id, month);

create trigger budgets_updated_at before update on public.budgets
  for each row execute function public.set_updated_at();

alter table public.budgets enable row level security;
revoke all on public.budgets from anon, authenticated;
grant select, insert, update, delete on public.budgets to authenticated, service_role;
create policy "own rows" on public.budgets for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
