-- GitHub integration (FR-P-04, SPEC 7.1): sync state, commit source, created webhooks
-- and the latest commit of every project for the board.

-- Sync state, written by the server after each sync: card and tab show it as text.
alter table public.projects
  add column github_error text check (
    github_error in ('not_found', 'branch_not_found', 'rate_limited', 'bad_token', 'unknown')
  ),
  add column github_synced_at timestamptz,
  -- The webhook could not be created: the GitHub tab shows how to add it by hand.
  add column github_hook_missing boolean not null default false;

-- The repository a commit came from. When a project switches repositories, old
-- commits stay for analytics (FR-D-06) but are no longer its latest commit.
alter table public.project_commits add column repo text;

update public.project_commits c
set repo = p.github_repo
from public.projects p
where p.id = c.project_id and p.user_id = c.user_id and p.github_repo is not null;

-- Nothing can tell where these came from.
delete from public.project_commits where repo is null;

alter table public.project_commits alter column repo set not null;

drop index public.project_commits_latest_idx;
create index project_commits_latest_idx
  on public.project_commits (user_id, project_id, lower(repo), committed_at desc);

-- Webhooks the app created itself. A webhook belongs to a repository, which several
-- projects may share: it is deleted only when no project uses the repository.
-- Webhooks added by hand are not listed here and are never deleted.
create table public.github_webhooks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  repo text not null,
  hook_id bigint not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index github_webhooks_repo_idx on public.github_webhooks (user_id, lower(repo));

create trigger github_webhooks_updated_at before update on public.github_webhooks
  for each row execute function public.set_updated_at();

alter table public.github_webhooks enable row level security;
revoke all on public.github_webhooks from anon, authenticated;
grant select, insert, update, delete on public.github_webhooks to authenticated, service_role;
create policy "own rows" on public.github_webhooks for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- One row per project with a repository: its state and latest commit from that repository.
create view public.project_github
with (security_invoker = true)
as
select
  p.id as project_id,
  p.user_id,
  p.github_repo,
  p.github_branch,
  p.github_error,
  p.github_synced_at,
  p.github_hook_missing,
  c.sha,
  c.message,
  c.author,
  c.committed_at,
  c.url
from public.projects p
left join lateral (
  select pc.sha, pc.message, pc.author, pc.committed_at, pc.url
  from public.project_commits pc
  where pc.user_id = p.user_id
    and pc.project_id = p.id
    and lower(pc.repo) = lower(p.github_repo)
  order by pc.committed_at desc
  limit 1
) c on true
where p.github_repo is not null;

revoke all on public.project_github from anon, authenticated;
grant select on public.project_github to authenticated, service_role;
