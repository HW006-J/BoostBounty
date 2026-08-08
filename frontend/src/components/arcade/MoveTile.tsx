import { cn } from "@/lib/cn";
import { MOVES } from "@/lib/rpsCommit";

interface MoveTileProps {
  value: number;
  selected: boolean;
  onClick: () => void;
  disabled?: boolean;
}

export function MoveTile({ value, selected, onClick, disabled }: MoveTileProps) {
  const meta = MOVES.find((m) => m.value === value);
  if (!meta) return null;

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "flex flex-1 flex-col items-center gap-2 rounded-xl border-2 py-6 transition-all duration-100",
        selected
          ? "border-brand-600 bg-brand-50 shadow-[0_4px_0_0_var(--color-brand-600)] -translate-y-0.5"
          : "border-border bg-surface hover:border-brand-300",
        disabled && "cursor-not-allowed opacity-50",
      )}
    >
      <span className="text-5xl" aria-hidden="true">
        {meta.icon}
      </span>
      <span className={cn("text-body font-extrabold", selected ? "text-brand-700" : "text-ink")}>
        {meta.label}
      </span>
    </button>
  );
}

export function MoveBadge({ move }: { move: number }) {
  const meta = MOVES.find((m) => m.value === move);
  return (
    <div className="flex flex-col items-center gap-1">
      <span className="text-4xl" aria-hidden="true">
        {meta?.icon ?? "❔"}
      </span>
      <span className="text-caption font-bold text-ink-muted">{meta?.label ?? "Hidden"}</span>
    </div>
  );
}
