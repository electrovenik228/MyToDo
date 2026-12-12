# MyToDo

Личное PWA-приложение: проекты, задачи, рутина, деньги и долги в одном месте.

Сейчас готов каркас (этап 1): навигация, темы и заглушки разделов. Прогресс — в [docs/PROGRESS.md](docs/PROGRESS.md), полное ТЗ — в [docs/SPEC.md](docs/SPEC.md).

## Что нужно

- Node.js 22.22.2 или новее (версия указана в `.nvmrc`)
- pnpm 12

С [fnm](https://github.com/Schniz/fnm):

```bash
fnm install 22 && fnm use 22
corepack enable
```

## Запуск

```bash
pnpm install
pnpm dev
```

Приложение откроется на http://localhost:3000.

Переменные окружения на этапе 1 не нужны. Для следующих этапов скопируй пример и заполни его — в файле написано, где взять каждое значение:

```bash
cp .env.example .env.local
```

## Команды

| Команда          | Что делает                            |
| ---------------- | ------------------------------------- |
| `pnpm dev`       | Запуск для разработки                 |
| `pnpm build`     | Production-сборка                     |
| `pnpm start`     | Запуск готовой сборки                 |
| `pnpm lint`      | Проверка ESLint                       |
| `pnpm typecheck` | Проверка типов                        |
| `pnpm test`      | Юнит-тесты (Vitest)                   |
| `pnpm e2e`       | Тесты в браузере (Playwright)         |
| `pnpm format`    | Форматирование (Prettier)             |
| `pnpm icons`     | Перегенерация иконок в `public/icons` |

Перед первым запуском `pnpm e2e` скачай браузер:

```bash
pnpm exec playwright install chromium
```

`pnpm e2e` сам собирает приложение и запускает его на порту 3100, поэтому `pnpm dev` можно не останавливать.

## Структура

```
app/(app)/           экраны приложения
components/ui/       компоненты shadcn/ui
components/layout/   навигация, шапка, кнопка «+», тема
lib/                 общая логика
tests/unit/          юнит-тесты
tests/e2e/           тесты в браузере
docs/                ТЗ и прогресс
```

Цвет акцента задаёт переменная `--brand` в `app/globals.css`: одно значение для светлой темы, другое для тёмной.
