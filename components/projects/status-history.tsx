"use client";

import { LoadError } from "@/components/load-error";
import { Skeleton } from "@/components/ui/skeleton";
import { formatMoment } from "@/lib/dates";
import { STATUS_LABELS } from "@/lib/projects/labels";
import { useProjectLog } from "@/lib/projects/queries";

export function StatusHistory({ projectId }: { projectId: string }) {
  const { data: log, isError, refetch } = useProjectLog(projectId);
  return (
    <section aria-labelledby="status-history">
      <h2 id="status-history" className="mb-3 font-medium">
        История статусов
      </h2>
      {log ? (
        <ol className="ml-1.5 border-l">
          {log.map(({ id, from_status, to_status, changed_at }) => (
            <li key={id} className="relative pb-4 pl-5 last:pb-0">
              <span
                className="absolute top-1.5 -left-[4.5px] size-2 rounded-full bg-muted-foreground"
                aria-hidden
              />
              <p>
                {from_status
                  ? `${STATUS_LABELS[from_status]} → ${STATUS_LABELS[to_status]}`
                  : `Создан в «${STATUS_LABELS[to_status]}»`}
              </p>
              <time
                dateTime={changed_at}
                className="text-sm text-muted-foreground"
              >
                {formatMoment(changed_at)}
              </time>
            </li>
          ))}
        </ol>
      ) : isError ? (
        <LoadError onRetry={() => void refetch()} />
      ) : (
        <Skeleton className="h-16 w-full" />
      )}
    </section>
  );
}
