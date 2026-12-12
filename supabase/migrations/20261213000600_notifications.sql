-- Push devices and the journal that prevents duplicate reminders.

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  endpoint text not null,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, endpoint)
);

create trigger push_subscriptions_updated_at before update on public.push_subscriptions
  for each row execute function public.set_updated_at();

alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from anon, authenticated;
grant select, insert, update, delete on public.push_subscriptions to authenticated, service_role;
create policy "own rows" on public.push_subscriptions for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create table public.notification_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind public.notification_kind not null,
  -- Empty for digests.
  ref_id uuid,
  channel public.notification_channel not null,
  scheduled_for timestamptz not null,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- "nulls not distinct": otherwise digests (ref_id is null) would never count as duplicates.
  unique nulls not distinct (user_id, kind, ref_id, channel, scheduled_for)
);

create trigger notification_log_updated_at before update on public.notification_log
  for each row execute function public.set_updated_at();

alter table public.notification_log enable row level security;
revoke all on public.notification_log from anon, authenticated;
grant select, insert, update, delete on public.notification_log to authenticated, service_role;
create policy "own rows" on public.notification_log for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
