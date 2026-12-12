-- Task progress and money per project (FR-P-05). One row per project, zeros when empty.

create view public.project_stats
with (security_invoker = true)
as
select
  p.id as project_id,
  p.user_id,
  coalesce(t.total, 0)::bigint as tasks_total,
  coalesce(t.done, 0)::bigint as tasks_done,
  coalesce(m.income, 0)::bigint as income,
  coalesce(m.expense, 0)::bigint as expense
from public.projects p
left join lateral (
  select
    count(*) as total,
    count(*) filter (where tasks.status = 'done') as done
  from public.tasks
  where tasks.user_id = p.user_id and tasks.project_id = p.id
) t on true
left join lateral (
  select
    sum(tr.amount) filter (where tr.kind = 'income') as income,
    sum(tr.amount) filter (where tr.kind = 'expense') as expense
  from public.transactions tr
  where tr.user_id = p.user_id and tr.project_id = p.id
) m on true;

revoke all on public.project_stats from anon, authenticated;
grant select on public.project_stats to authenticated, service_role;
