import type { LucideIcon } from "lucide-react";

type EmptyStateProps = {
  icon: LucideIcon;
  title: string;
  hint: string;
  /** A button that fills the list. */
  children?: React.ReactNode;
};

export function EmptyState({
  icon: Icon,
  title,
  hint,
  children,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed px-6 py-16 text-center">
      <Icon className="size-10 text-muted-foreground" aria-hidden />
      <h2 className="mt-4 font-medium">{title}</h2>
      <p className="mt-1 max-w-xs text-sm text-muted-foreground">{hint}</p>
      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}
