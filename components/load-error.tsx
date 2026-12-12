"use client";

import { Button } from "@/components/ui/button";

export function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-4 rounded-xl border border-dashed px-6 py-12 text-center"
    >
      <p>Не получилось загрузить. Проверь интернет.</p>
      <Button variant="outline" className="h-11 px-4" onClick={onRetry}>
        Повторить
      </Button>
    </div>
  );
}
