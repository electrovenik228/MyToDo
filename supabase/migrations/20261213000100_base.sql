-- Shared enums and the updated_at trigger function.

create type public.project_status as enum ('idea', 'potential', 'in_progress', 'paused', 'done', 'archived');
create type public.project_type as enum ('client', 'own', 'study', 'course', 'content');
create type public.project_priority as enum ('low', 'medium', 'high');
create type public.task_status as enum ('todo', 'in_progress', 'done');
create type public.goal_period as enum ('week', 'month');
create type public.habit_kind as enum ('boolean', 'count', 'duration');
create type public.category_kind as enum ('income', 'expense');
create type public.transaction_source as enum ('app', 'telegram');
create type public.debt_direction as enum ('i_owe', 'owed_to_me');
create type public.debt_status as enum ('open', 'closed');
create type public.notification_kind as enum ('morning', 'midday', 'evening', 'task', 'habit', 'debt', 'recurring_payment');
create type public.notification_channel as enum ('telegram', 'push');

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

revoke execute on function public.set_updated_at() from public, anon, authenticated;
