-- Every new user gets a profile and the default categories (FR-F-02).
-- Security definer: the trigger runs as the Auth service, which cannot write to public.

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (user_id) values (new.id);

  insert into public.categories (user_id, kind, name)
  select new.id, c.kind::public.category_kind, c.name
  from (
    values
      ('income', 'Клиентские проекты'),
      ('income', 'Свои продукты'),
      ('income', 'Зарплата'),
      ('income', 'Прочее'),
      ('expense', 'Еда'),
      ('expense', 'Транспорт'),
      ('expense', 'Подписки и сервисы ИИ'),
      ('expense', 'Техника'),
      ('expense', 'Учёба'),
      ('expense', 'Спорт'),
      ('expense', 'Зарплаты команде'),
      ('expense', 'Прочее')
  ) as c (kind, name);

  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();
