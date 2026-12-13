# MyToDo

Личное PWA-приложение: проекты, задачи, рутина, деньги и долги в одном месте.

Готовы каркас (этап 1), база данных и вход (этап 2). Разделы пока пустые. Прогресс — в [docs/PROGRESS.md](docs/PROGRESS.md), полное ТЗ — в [docs/SPEC.md](docs/SPEC.md).

## Что нужно

- Node.js 22.22.2 или новее (версия указана в `.nvmrc`)
- pnpm 12
- Docker — для локальной базы Supabase

С [fnm](https://github.com/Schniz/fnm):

```bash
fnm install 22 && fnm use 22
corepack enable
```

## Запуск

```bash
pnpm install
cp .env.example .env.local       # заполни ключи Supabase и ALLOWED_EMAIL
pnpm exec supabase start -x studio
pnpm dev
```

Приложение откроется на http://localhost:3000. Перед первым `pnpm dev` создай `.env.development.local` — см. ниже.

### Какие ключи где

| Файл                     | База                     | Когда работает                  |
| ------------------------ | ------------------------ | ------------------------------- |
| `.env.local`             | облачная, **production** | `pnpm build` и `pnpm start`     |
| `.env.development.local` | локальная                | `pnpm dev`, важнее `.env.local` |

Оба файла git не видит. `pnpm build && pnpm start` на своём компьютере работает с production-базой. Тесты берут ключи у локального Supabase и в production попасть не могут.

## Локальный Supabase

Порты 553xx вместо обычных 543xx, чтобы не мешать другим проектам:

| Что              | Адрес                                                     |
| ---------------- | --------------------------------------------------------- |
| API              | http://127.0.0.1:55321                                    |
| Postgres         | `postgresql://postgres:postgres@127.0.0.1:55322/postgres` |
| Studio           | http://127.0.0.1:55323                                    |
| Письма (Mailpit) | http://127.0.0.1:55324                                    |

`-x studio` запускает базу без веб-интерфейса Studio: он большой и занимает память. Нужен — запусти без этого флага.

Создай `.env.development.local`. Значения покажет `pnpm exec supabase status --output env`:

```bash
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:55321
NEXT_PUBLIC_SUPABASE_ANON_KEY=  # ANON_KEY
SUPABASE_SERVICE_ROLE_KEY=      # SERVICE_ROLE_KEY
APP_URL=http://localhost:3000
```

`ALLOWED_EMAIL`, `GITHUB_TOKEN` и `GITHUB_WEBHOOK_SECRET` берутся из `.env.local`. Поэтому `pnpm dev` читает настоящие репозитории, но вебхуки не создаёт и не удаляет: с `APP_URL` на localhost приложение их не трогает.

```bash
pnpm exec supabase db reset   # пересоздать локальную базу из миграций, данные сотрутся
pnpm db:types                 # обновить lib/database.types.ts после новой миграции
pnpm exec supabase stop       # остановить, данные сохранятся
```

### Вход локально

1. Открой http://localhost:3000 и введи адрес из `ALLOWED_EMAIL`.
2. Настоящее письмо не уходит. Открой его в Mailpit: http://127.0.0.1:55324.
3. Перейди по ссылке или введи код из 6 цифр.

Шаблон письма — `supabase/templates/sign-in.html`. После его правки перезапусти Supabase (`stop`, потом `start`).

## Команды

| Команда          | Что делает                            |
| ---------------- | ------------------------------------- |
| `pnpm dev`       | Запуск для разработки                 |
| `pnpm build`     | Production-сборка                     |
| `pnpm start`     | Запуск готовой сборки                 |
| `pnpm lint`      | Проверка ESLint                       |
| `pnpm typecheck` | Проверка типов                        |
| `pnpm test`      | Юнит-тесты (Vitest)                   |
| `pnpm test:db`   | Тесты базы: RLS и триггеры            |
| `pnpm e2e`       | Тесты в браузере (Playwright)         |
| `pnpm db:types`  | Типы TypeScript из локальной базы     |
| `pnpm format`    | Форматирование (Prettier)             |
| `pnpm icons`     | Перегенерация иконок в `public/icons` |

Для `pnpm test:db` и `pnpm e2e` нужен запущенный локальный Supabase. Перед первым запуском `pnpm e2e` скачай браузер:

```bash
pnpm exec playwright install chromium
```

`pnpm e2e` сам собирает приложение и запускает его на порту 3100, поэтому `pnpm dev` можно не останавливать. Вместо GitHub приложение в e2e ходит в заглушку на порту 3101 с ненастоящим токеном. После e2e в `.next` остаётся сборка с локальными ключами: перед `pnpm start` запусти `pnpm build`.

## Структура

```
app/(auth)/login/    вход
app/(app)/           экраны приложения, только после входа
app/auth/callback/   сюда ведёт ссылка из письма
app/api/github/      вебхук GitHub: без сессии, проверяет подпись
proxy.ts             проверка входа на каждом запросе (бывший middleware)
components/ui/       компоненты shadcn/ui
components/layout/   навигация, шапка, кнопка «+», тема
lib/                 общая логика
lib/supabase/        клиенты Supabase для сервера, браузера и proxy
lib/github/          GitHub: разбор адреса, Octokit, синхронизация, вебхук
supabase/            миграции, настройки и шаблон письма
tests/unit/          юнит-тесты
tests/db/            тесты базы
tests/e2e/           тесты в браузере и заглушка GitHub API
tests/fixtures/      примеры payload от GitHub
docs/                ТЗ и прогресс
```

Цвет акцента задаёт переменная `--brand` в `app/globals.css`: одно значение для светлой темы, другое для тёмной.

## Release checklist

Один раз в облачном проекте Supabase, перед первым входом в production.

1. **Миграции.** `pnpm exec supabase link`, затем `pnpm exec supabase db push --remote`. Без `--remote` команда работает с локальной базой. Новую миграцию применяй до `git push`: код на Vercel сразу ждёт новую схему.
2. **Vercel → Environment Variables:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `ALLOWED_EMAIL`, `APP_URL`. URL — только `https://<ref>.supabase.co`, без `/rest/v1/`.
3. **Authentication → URL Configuration:**
   - Site URL: значение `APP_URL`;
   - Redirect URLs: `<APP_URL>/auth/callback`.
4. **Authentication → Email:** длина кода (Email OTP length) — 6, срок (Email OTP expiration) — 3600 секунд.
5. **Authentication → Email Templates.** В двух шаблонах, **Confirm sign up** (первый вход) и **Magic link** (все следующие), поставь одно и то же:

   Subject:

   ```text
   Вход в MyToDo
   ```

   Body:

   ```html
   <h2>Вход в MyToDo</h2>
   <p>
     <a href="{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=email"
       >Войти</a
     >
   </p>
   <p>Или введи код в приложении:</p>
   <p style="font-size: 24px; letter-spacing: 4px">
     <strong>{{ .Token }}</strong>
   </p>
   <p>Ссылка и код действуют 1 час. Если это не ты, ничего не делай.</p>
   ```

   Со стандартным шаблоном кода в письме не будет, а ссылка сработает только в том браузере, где её запросили.

6. **Почта и первый вход.** В Authentication → Emails → SMTP Settings подключён свой SMTP (Gmail). Встроенная почта Supabase не подходит: она пишет только участникам организации, и шаблоны писем с ней не работают. После настройки войди на production-адресе.
7. **Закрой регистрацию.** Сразу после первого входа выключи **Allow new users to sign up**. Иначе любой может создать аккаунт через API Supabase. Твоих данных он не увидит, но аккаунт появится.
8. **Проверь:** вход с чужим адресом отклоняется, вход по ссылке и по коду работает, на iPhone код подходит в установленном приложении.
