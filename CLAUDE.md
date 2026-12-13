# MyToDo — правила для агента

## Контекст
- Личное PWA-приложение на одного пользователя. Полное ТЗ: docs/SPEC.md. Прогресс: docs/PROGRESS.md.
- Перед работой перечитай разделы SPEC, на которые ссылается задача, и PROGRESS.md.
- Интерфейс на русском. Валюта — сом (целые числа). Часовой пояс — Asia/Bishkek.

## Стек (не менять без спроса)
Next.js App Router, TypeScript strict, Tailwind, shadcn/ui, next-themes, TanStack Query,
React Hook Form + Zod, dnd-kit, Recharts, date-fns-tz, Supabase, @octokit/rest, grammY, web-push,
Serwist, react-markdown + remark-gfm, sonner, Vitest, Playwright, pnpm.

## Команды
- pnpm dev | pnpm build | pnpm lint | pnpm typecheck | pnpm test | pnpm e2e
- supabase db reset | supabase gen types typescript --local > lib/database.types.ts

## Правила кода
- Никакого `any`. Все входные данные (формы, API, вебхуки) проверяются Zod-схемой.
- Деньги — только через lib/money.ts. Даты — только через lib/dates.ts. Никакого `new Date().getDate()` для «сегодня».
- Схема БД меняется только новой миграцией в supabase/migrations. Старые миграции не редактируй.
- У каждой новой таблицы — RLS и политика user_id = auth.uid().
- service_role ключ — только в серверных маршрутах (вебхуки, cron), никогда в клиентском коде.
- Секреты не коммитить. Новая переменная → сразу в .env.example с комментарием.
- Компоненты — mobile-first, области нажатия от 44 px, тёмная тема.
- Тексты интерфейса короткие, по-русски, без канцелярита.

## Как работать
1. Сначала план: файлы, миграции, тесты, риски. Жди подтверждения.
2. Реализуй маленькими шагами, коммит после каждого законченного куска (Conventional Commits).
3. Перед тем как сказать «готово»: pnpm lint && pnpm typecheck && pnpm test зелёные.
4. Не делай того, чего нет в задаче и SPEC. Идеи записывай в docs/IDEAS.md.
5. Если ТЗ неоднозначно или противоречит самому себе — остановись и спроси.
6. В конце сессии обнови docs/PROGRESS.md: что сделано, что дальше, известные проблемы.
7. Не удаляй и не сбрасывай удалённую (production) базу. supabase db push — только по явной просьбе.