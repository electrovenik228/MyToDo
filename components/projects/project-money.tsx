"use client";

import { Wallet } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { LoadError } from "@/components/load-error";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDay } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import {
  TRANSACTIONS_LIMIT,
  useProjectTransactions,
  type ProjectStats,
} from "@/lib/projects/queries";
import { cn } from "@/lib/utils";

const INCOME = "text-green-700 dark:text-green-400";

/** Read-only until the finance module (stage 7). */
export function ProjectMoney({
  projectId,
  stats,
}: {
  projectId: string;
  stats: ProjectStats;
}) {
  const {
    data: transactions,
    isError,
    refetch,
  } = useProjectTransactions(projectId);
  if (!transactions) {
    return isError ? (
      <LoadError onRetry={() => void refetch()} />
    ) : (
      <Skeleton className="h-32 w-full" />
    );
  }
  if (transactions.length === 0) {
    return (
      <EmptyState
        icon={Wallet}
        title="Операций пока нет"
        hint="Доходы и расходы по проекту можно будет добавить в разделе «Деньги»."
      />
    );
  }
  const total = stats.income - stats.expense;
  return (
    <>
      <dl className="grid gap-2 rounded-xl border p-4">
        <Row label="Доходы" value={stats.income} className={INCOME} />
        <Row
          label="Расходы"
          value={stats.expense}
          className="text-destructive"
        />
        <Row
          label="Итог"
          value={total}
          className="text-base font-semibold"
          testId="project-total"
        />
      </dl>
      {transactions.length === TRANSACTIONS_LIMIT && (
        <p className="mt-4 text-muted-foreground">
          Последние {TRANSACTIONS_LIMIT} операций
        </p>
      )}
      <ul className="mt-4 divide-y rounded-xl border">
        {transactions.map(
          ({ id, kind, amount, occurred_on, note, categories }) => (
            <li key={id} className="flex items-center gap-3 px-3 py-2">
              <div className="min-w-0 flex-1">
                <p className="truncate">{note || categories.name}</p>
                <p className="truncate text-sm text-muted-foreground">
                  {formatDay(occurred_on)}
                  {note && ` · ${categories.name}`}
                </p>
              </div>
              <span
                className={cn(
                  "shrink-0 tabular-nums",
                  kind === "income" ? INCOME : "text-destructive",
                )}
              >
                {kind === "income" ? "+" : "−"}
                {formatMoney(amount)}
              </span>
            </li>
          ),
        )}
      </ul>
    </>
  );
}

function Row({
  label,
  value,
  className,
  testId,
}: {
  label: string;
  value: number;
  className: string;
  testId?: string;
}) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={cn("tabular-nums", className)} data-testid={testId}>
        {formatMoney(value)}
      </dd>
    </div>
  );
}
