-- Profile, projects, commits and the status journal.
-- Foreign keys between user tables include user_id: plain ones bypass RLS and would
-- let one user link to another user's rows.

create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  timezone text not null default 'Asia/Bishkek',
  morning_time time not null default '09:30',
  midday_time time not null default '14:00',
  evening_time time not null default '22:30',
  telegram_chat_id bigint unique,
  telegram_link_code text unique,
  telegram_link_expires_at timestamptz,
  telegram_enabled boolean not null default false,
  push_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id),
  check ((telegram_link_code is null) = (telegram_link_expires_at is null))
);

create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
grant select, insert, update, delete on public.profiles to authenticated, service_role;
create policy "own rows" on public.profiles for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (btrim(title) <> ''),
  type public.project_type not null default 'own',
  client text,
  summary text,
  description_md text,
  status public.project_status not null default 'idea',
  -- Order inside a column; a moved card gets a value between its neighbours.
  position numeric not null default 0,
  priority public.project_priority not null default 'medium',
  deadline date,
  budget bigint check (budget > 0),
  color text,
  tags text[] not null default '{}',
  links jsonb not null default '[]' check (jsonb_typeof(links) = 'array'),
  github_repo text check (github_repo ~ '^[A-Za-z0-9-]+/[A-Za-z0-9._-]+$'),
  github_branch text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, id)
);
create index projects_board_idx on public.projects (user_id, status, position);
create index projects_deadline_idx on public.projects (user_id, deadline) where deadline is not null;
create index projects_github_repo_idx on public.projects (lower(github_repo)) where github_repo is not null;

create trigger projects_updated_at before update on public.projects
  for each row execute function public.set_updated_at();

alter table public.projects enable row level security;
revoke all on public.projects from anon, authenticated;
grant select, insert, update, delete on public.projects to authenticated, service_role;
create policy "own rows" on public.projects for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create table public.project_commits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  project_id uuid not null,
  sha text not null,
  message text not null,
  author text not null,
  committed_at timestamptz not null,
  url text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, sha),
  foreign key (user_id, project_id) references public.projects (user_id, id) on delete cascade
);
create index project_commits_latest_idx on public.project_commits (user_id, project_id, committed_at desc);
create index project_commits_date_idx on public.project_commits (user_id, committed_at);

create trigger project_commits_updated_at before update on public.project_commits
  for each row execute function public.set_updated_at();

alter table public.project_commits enable row level security;
revoke all on public.project_commits from anon, authenticated;
grant select, insert, update, delete on public.project_commits to authenticated, service_role;
create policy "own rows" on public.project_commits for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create table public.project_status_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  project_id uuid not null,
  -- Empty for the first entry, written when the project is created.
  from_status public.project_status,
  to_status public.project_status not null,
  changed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (user_id, project_id) references public.projects (user_id, id) on delete cascade,
  check (from_status is distinct from to_status)
);
create index project_status_log_project_idx on public.project_status_log (user_id, project_id, changed_at);

create trigger project_status_log_updated_at before update on public.project_status_log
  for each row execute function public.set_updated_at();

alter table public.project_status_log enable row level security;
revoke all on public.project_status_log from anon, authenticated;
grant select, insert, update, delete on public.project_status_log to authenticated, service_role;
create policy "own rows" on public.project_status_log for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create function public.log_project_status()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.project_status_log (user_id, project_id, from_status, to_status)
    values (new.user_id, new.id, null, new.status);
  elsif new.status is distinct from old.status then
    insert into public.project_status_log (user_id, project_id, from_status, to_status)
    values (new.user_id, new.id, old.status, new.status);
  end if;
  return null;
end;
$$;

revoke execute on function public.log_project_status() from public, anon, authenticated;

create trigger projects_log_status after insert or update of status on public.projects
  for each row execute function public.log_project_status();
