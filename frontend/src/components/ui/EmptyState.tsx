import type { ReactNode } from "react";

interface EmptyStateProps {
  icon: string;
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-border bg-surface-2/50 px-6 py-16 text-center">
      <span className="text-5xl" aria-hidden="true">
        {icon}
      </span>
      <h3 className="mt-4 text-h3 font-extrabold text-ink">{title}</h3>
      <p className="mt-2 max-w-sm text-body text-ink-muted">{description}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
